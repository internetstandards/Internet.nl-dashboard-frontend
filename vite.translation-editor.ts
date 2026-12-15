import { createHash, randomUUID } from 'node:crypto'
import { readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { dirname, join, resolve } from 'node:path'
import type { TLSSocket } from 'node:tls'
import { fileURLToPath } from 'node:url'
import { applyEdits, modify } from 'jsonc-parser'
import type { Plugin } from 'vite'
import { registerTranslationKey } from './vite.translation-metadata.ts'

const apiPath = '/__translation-editor/key'
const loopbackAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const unsafePathSegments = new Set(['__proto__', 'constructor', 'prototype'])
const maximumBodySize = 1024 * 1024

class EditorError extends Error {
  constructor(readonly status: number, message: string, readonly details = {}) {
    super(message)
  }
}

function assertLocalRequest(request: IncomingMessage) {
  const { host, origin } = request.headers
  if (!loopbackAddresses.has(request.socket.remoteAddress ?? '')
    || !host || !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)) {
    throw new EditorError(403, 'Open the translation editor on localhost.')
  }

  const protocol = (request.socket as TLSSocket).encrypted ? 'https' : 'http'
  if (origin && origin !== `${protocol}://${host}`) {
    throw new EditorError(403, 'Cross-origin translation requests are blocked.')
  }
}

function translationPath(key: unknown) {
  if (typeof key !== 'string' || !key || key.length > 500) {
    throw new EditorError(400, 'A valid translation key is required.')
  }

  const path = key.split('.')
  if (path.some(segment => !segment.trim() || unsafePathSegments.has(segment)
    || [...segment].some(char => char.charCodeAt(0) < 32))) {
    throw new EditorError(400, 'This translation key cannot be edited.')
  }
  return path
}

function valueAtPath(messages: unknown, path: string[]) {
  let value = messages
  for (const segment of path) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { exists: false, value: '', editable: false }
    }
    if (!Object.hasOwn(value, segment)) {
      return { exists: false, value: '', editable: true, insertionProperty: segment }
    }
    value = Reflect.get(value, segment)
  }

  return {
    exists: true,
    value: typeof value === 'string' ? value : JSON.stringify(value),
    editable: typeof value === 'string',
  }
}

function revisionFor(contents: string) {
  return createHash('sha256').update(contents).digest('hex')
}

function localeValue(locale: string, path: string[], contents: string) {
  const { exists, value, editable } = valueAtPath(JSON.parse(contents), path)
  return { locale, exists, value, editable, revision: revisionFor(contents) }
}

async function localeFiles(directory: string) {
  const entries = await readdir(directory, { withFileTypes: true })
  return new Map(entries
    .filter(entry => entry.isFile() && /^[a-z]{2,3}(?:-[a-zA-Z0-9]+)*\.json$/.test(entry.name))
    .map(entry => [entry.name.slice(0, -5), join(directory, entry.name)] as const))
}

async function readBody(request: IncomingMessage) {
  const contentType = request.headers['content-type']?.split(';')[0].trim().toLowerCase()
  if (contentType !== 'application/json') {
    throw new EditorError(415, 'The request must contain JSON.')
  }

  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > maximumBodySize) {
      request.resume()
      throw new EditorError(413, 'The translation is too large.')
    }
    chunks.push(chunk)
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown> | null
  } catch {
    throw new EditorError(400, 'The request contains invalid JSON.')
  }
}

function sendJson(response: ServerResponse, status: number, body: unknown) {
  response.statusCode = status
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.end(JSON.stringify(body))
}

function updateTranslation(contents: string, path: string[], value: string) {
  const existing = valueAtPath(JSON.parse(contents), path)
  if (!existing.editable) throw new EditorError(409, 'This key conflicts with a value in the locale file.')

  const edits = modify(contents, path, value, {
    formattingOptions: { eol: contents.includes('\r\n') ? '\r\n' : '\n', insertSpaces: false, tabSize: 1, keepLines: true },
    getInsertionIndex: properties => {
      const property = existing.insertionProperty ?? path[path.length - 1]
      const index = properties.findIndex(candidate => candidate.localeCompare(property) > 0)
      return index < 0 ? properties.length : index
    },
  })
  return applyEdits(contents, edits)
}

async function writeAtomically(file: string, contents: string) {
  const temporary = join(dirname(file), `.${randomUUID()}.translation-editor.tmp`)
  const mode = (await stat(file)).mode & 0o777
  try {
    await writeFile(temporary, contents, { encoding: 'utf8', mode, flag: 'wx' })
    await rename(temporary, file)
  } catch (error) {
    await unlink(temporary).catch(() => undefined)
    throw error
  }
}

export function translationEditorPlugin(localesDirectory = fileURLToPath(new URL('./src/locales', import.meta.url))): Plugin {
  const directory = resolve(localesDirectory)
  const projectFile = join(directory, 'dashboard-frontend.babel')
  const savedRevisions = new Map<string, string>()
  let pendingWrite = Promise.resolve()

  async function saveTranslation(file: string, locale: string, path: string[], revision: string, value: string) {
    const contents = await readFile(file, 'utf8')
    const current = localeValue(locale, path, contents)
    if (current.revision !== revision) {
      throw new EditorError(409, 'The locale file changed after the editor was opened.', { current })
    }

    const updated = updateTranslation(contents, path, value)
    const result = localeValue(locale, path, updated)
    if (!result.exists || result.value !== value) {
      throw new EditorError(500, 'The updated translation could not be verified.')
    }

    const metadata = await readFile(projectFile, 'utf8')
    const updatedMetadata = registerTranslationKey(metadata, path)
    if (updatedMetadata !== metadata) await writeAtomically(projectFile, updatedMetadata)

    if (updated !== contents) {
      savedRevisions.set(file, result.revision)
      try {
        await writeAtomically(file, updated)
      } catch (error) {
        savedRevisions.delete(file)
        throw error
      }
    }
    return result
  }

  return {
    name: 'translation-editor',
    apply: 'serve',
    config: () => ({ define: { __TRANSLATION_EDITOR__: true } }),
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (!request.url?.startsWith(apiPath)) return next()
        const url = new URL(request.url, 'http://localhost')
        if (url.pathname !== apiPath) return next()

        try {
          assertLocalRequest(request)
          if (request.method === 'GET') {
            const path = translationPath(url.searchParams.get('key'))
            const files = await localeFiles(directory)
            const locales = await Promise.all([...files].map(async ([locale, file]) =>
              localeValue(locale, path, await readFile(file, 'utf8'))))
            sendJson(response, 200, { locales })
          } else if (request.method === 'PUT') {
            const { key, locale, revision, value } = await readBody(request) ?? {}
            const path = translationPath(key)
            const files = await localeFiles(directory)
            const file = typeof locale === 'string' ? files.get(locale) : undefined
            if (!file || typeof locale !== 'string') throw new EditorError(400, 'An unknown locale was requested.')
            if (typeof revision !== 'string' || !/^[a-f0-9]{64}$/.test(revision)) {
              throw new EditorError(400, 'A valid file revision is required.')
            }
            if (typeof value !== 'string' || value.length > 100_000) {
              throw new EditorError(400, 'The translation must be a string of at most 100,000 characters.')
            }

            // Serialize revisions and BabelEdit updates shared by all browser tabs.
            const save = pendingWrite.then(() => saveTranslation(file, locale, path, revision, value))
            pendingWrite = save.then(() => undefined, () => undefined)
            sendJson(response, 200, await save)
          } else {
            response.setHeader('Allow', 'GET, PUT')
            sendJson(response, 405, { error: 'Use GET to read translations or PUT to save them.' })
          }
        } catch (error) {
          if (error instanceof EditorError) {
            sendJson(response, error.status, { error: error.message, ...error.details })
          } else {
            console.error('[translation-editor]', error)
            sendJson(response, 500, { error: 'The translation could not be read or saved.' })
          }
        }
      })
    },
    async handleHotUpdate({ file, read }) {
      const revision = savedRevisions.get(file)
      if (!revision) return

      // The editor previews its own saves without reloading the page or losing drafts.
      if (revisionFor(await read()) === revision) return []
      savedRevisions.delete(file)
    },
  }
}
