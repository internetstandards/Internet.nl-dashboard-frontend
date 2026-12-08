<template>
  <Teleport :to="teleportTarget">
    <div class="translation-key-panel d-print-none">
      <button
        class="translation-key-panel__toggle"
        type="button"
        :aria-expanded="open"
        aria-controls="translation-key-list"
        @click="open = !open"
      >
        <span>i18n keys</span>
        <strong>{{ entries.length }}</strong>
      </button>

      <!-- Keep the drawer controls on either side of the native dialog in the Bootstrap tab order. -->
      <dialog
        v-if="editorKey"
        ref="editorDialog"
        aria-labelledby="translation-editor-title"
        class="translation-editor d-print-none"
        @cancel.prevent="closeEditor"
        @click.self="closeEditor"
        @keydown.esc.stop
      >
        <div class="translation-editor__header">
          <div>
            <strong id="translation-editor-title">Edit translations</strong>
            <code>{{ editorKey }}</code>
          </div>
          <button aria-label="Close translation editor" type="button" @click="closeEditor">×</button>
        </div>

        <div class="translation-editor__summary">
          <p>Changes are saved to <code>src/locales</code> and previewed on the page.</p>
          <div class="translation-editor__controls">
            <input
              v-model.trim="editorSearch"
              aria-label="Filter locales or translations"
              placeholder="Filter locales or text"
              type="search"
            />
            <button type="button" @click="copyText(editorKey)">{{ copyStatus || 'Copy key' }}</button>
          </div>
        </div>

        <p v-if="editorLoading" class="translation-editor__message" role="status">Loading translations…</p>
        <p v-else-if="editorError" class="translation-editor__message translation-editor__error" role="alert">
          {{ editorError }}
        </p>
        <p v-else-if="!filteredEditorLocales.length" class="translation-editor__message">No matching locales.</p>
        <ul v-else class="translation-editor__locales">
          <li v-for="locale in filteredEditorLocales" :key="locale.locale">
            <form @submit.prevent="saveLocale(locale)">
              <div class="translation-editor__locale-heading">
                <strong>{{ locale.locale }}</strong>
                <span v-if="locale.locale === pageLocale">Page locale</span>
                <small :class="{ 'translation-editor__missing': !locale.exists }">
                  {{ localeStatus(locale) }}
                </small>
              </div>
              <textarea
                v-model="locale.draft"
                :aria-label="`${locale.locale} translation for ${editorKey}`"
                :disabled="!locale.editable || locale.saving"
                :placeholder="usesEnglishFallback(locale) ? `English fallback · ${englishTranslation?.value}` : ''"
                rows="3"
              />
              <div class="translation-editor__save">
                <small v-if="locale.error" class="translation-editor__error" role="alert">
                  {{ locale.error }}
                </small>
                <small v-else-if="locale.notice" class="translation-editor__saved" role="status">
                  {{ locale.notice }}
                </small>
                <button type="submit" :disabled="!canSave(locale)">{{ locale.saving ? 'Saving…' : 'Save' }}</button>
              </div>
            </form>
          </li>
        </ul>
      </dialog>

      <section
        v-if="open"
        id="translation-key-list"
        class="translation-key-panel__drawer"
        aria-label="Translations used on this page"
      >
        <div class="translation-key-panel__header">
          <div>
            <strong>Translations used on this page</strong>
            <small>{{ pagePath }}</small>
          </div>
          <button
            aria-label="Close translation key list"
            class="translation-key-panel__close"
            type="button"
            @click="open = false"
          >
            ×
          </button>
        </div>

        <div class="translation-key-panel__controls">
          <input
            ref="searchInput"
            v-model.trim="search"
            aria-label="Filter translation keys and values"
            placeholder="Filter keys or translated text"
            type="search"
          />
          <select v-model="sourceFilter" aria-label="Filter by translation source">
            <option value="all">All sources ({{ entries.length }})</option>
            <option value="native">Native {{ pageLocale }} ({{ sourceCounts.native }})</option>
            <option value="fallback">Fallback ({{ sourceCounts.fallback }})</option>
            <option value="missing">Missing ({{ sourceCounts.missing }})</option>
          </select>
          <button type="button" :disabled="!filteredEntries.length" @click="copyVisibleKeys">
            {{ copyStatus || `Copy ${filteredEntries.length} ${filteredEntries.length === 1 ? 'key' : 'keys'}` }}
          </button>
        </div>

        <p class="translation-key-panel__hint">
          Select a key to edit its translations. More keys appear as you open content on this page.
        </p>

        <ul v-if="filteredEntries.length">
          <li v-for="entry in filteredEntries" :key="entry.key" class="translation-key-panel__entry-row">
            <button
              class="translation-key-panel__entry"
              type="button"
              :title="`Edit ${entry.key}`"
              @click="openEditor(entry.key)"
            >
              <span class="translation-key-panel__key-line">
                <code>{{ entry.key }}</code>
                <span
                  class="translation-key-panel__source"
                  :class="`translation-key-panel__source--${entry.source}`"
                >
                  {{ entry.source }}{{ entry.sourceLocale ? ` · ${entry.sourceLocale}` : '' }}
                </span>
              </span>
              <span class="translation-key-panel__value">{{ entry.value }}</span>
            </button>
            <button
              class="translation-key-panel__copy"
              type="button"
              :aria-label="`Copy ${entry.key}`"
              @click="copyText(entry.key)"
            >
              Copy
            </button>
          </li>
        </ul>
        <p v-else class="translation-key-panel__empty">No matching translation keys.</p>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n, type LocaleMessageValue } from 'vue-i18n'
import {
  pageTranslationEntries as entries,
  pageTranslationLocale as pageLocale,
  pageTranslationPath as pagePath,
  type PageTranslationSource,
} from '@/dev/translationKeyCollector'

interface LocaleValue {
  editable: boolean
  exists: boolean
  locale: string
  revision: string
  value: string
}

interface EditableLocale extends LocaleValue {
  draft: string
  error: string
  notice: string
  saving: boolean
}

interface EditorResponse extends Partial<LocaleValue> {
  current?: LocaleValue
  error?: string
  locales?: LocaleValue[]
}

const apiPath = '/__translation-editor/key'
const composer = useI18n({ useScope: 'global' })
const teleportTarget = shallowRef<HTMLElement | string>('body')
const open = ref(false)
const search = ref('')
const searchInput = ref<HTMLInputElement>()
const sourceFilter = ref<'all' | PageTranslationSource>('all')
const copyStatus = ref('')
const editorDialog = ref<HTMLDialogElement>()
const editorKey = ref('')
const editorSearch = ref('')
const editorLoading = ref(false)
const editorError = ref('')
const editorLocales = ref<EditableLocale[]>([])
let editorRequest: AbortController | undefined
let copyStatusTimer: ReturnType<typeof setTimeout> | undefined
let modalObserver: MutationObserver | undefined

const sourceCounts = computed(() => {
  const counts = { native: 0, fallback: 0, missing: 0 }
  for (const entry of entries.value) counts[entry.source]++
  return counts
})

const filteredEntries = computed(() => {
  const query = search.value.toLocaleLowerCase()
  return entries.value.filter(entry =>
    (sourceFilter.value === 'all' || entry.source === sourceFilter.value)
    && (entry.key.toLocaleLowerCase().includes(query) || entry.value.toLocaleLowerCase().includes(query)))
})

const englishTranslation = computed(() => editorLocales.value.find(locale => locale.locale === 'en'))
const filteredEditorLocales = computed(() => {
  const query = editorSearch.value.toLocaleLowerCase()
  const priority = (locale: string) => {
    if (locale === pageLocale.value) return 0
    return locale === 'en' ? 1 : 2
  }
  return editorLocales.value
    .filter(locale => locale.locale.toLocaleLowerCase().includes(query) || locale.value.toLocaleLowerCase().includes(query))
    .sort((left, right) => priority(left.locale) - priority(right.locale) || left.locale.localeCompare(right.locale))
})

watch(open, async isOpen => {
  if (!isOpen) return
  await nextTick()
  searchInput.value?.focus()
  searchInput.value?.select()
})

async function updateTeleportTarget() {
  const modals = Array.from(document.querySelectorAll<HTMLElement>('.modal.show[role="dialog"]'))
  const target = modals.find(modal => modal.classList.contains('stack-inverse-position-0')) ?? modals.at(-1) ?? 'body'
  if (target === teleportTarget.value) return

  // Both windows must be descendants of the active Bootstrap modal for its focus trap.
  const dialog = editorDialog.value
  const wasOpen = dialog?.open
  if (wasOpen) dialog.close()
  teleportTarget.value = target
  if (wasOpen) {
    await nextTick()
    if (editorDialog.value === dialog && dialog.isConnected && !dialog.open) dialog.showModal()
  }
}

onMounted(() => {
  modalObserver = new MutationObserver(updateTeleportTarget)
  modalObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
  void updateTeleportTarget()
})

onBeforeUnmount(() => {
  modalObserver?.disconnect()
  editorRequest?.abort()
  clearTimeout(copyStatusTimer)
})

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    copyStatus.value = 'Copied'
  } catch {
    copyStatus.value = 'Copy failed'
  }
  clearTimeout(copyStatusTimer)
  copyStatusTimer = setTimeout(() => { copyStatus.value = '' }, 1500)
}

function copyVisibleKeys() {
  return copyText(filteredEntries.value.map(entry => entry.key).join('\n'))
}

function closeEditor() {
  editorRequest?.abort()
  editorDialog.value?.close()
  editorKey.value = ''
  editorLocales.value = []
}

async function responseBody(response: Response): Promise<EditorResponse> {
  return (await response.json().catch(() => null)) ?? {}
}

async function openEditor(key: string) {
  editorRequest?.abort()
  const request = new AbortController()
  editorRequest = request
  editorKey.value = key
  editorSearch.value = ''
  editorError.value = ''
  editorLoading.value = true
  editorLocales.value = []

  await nextTick()
  editorDialog.value?.showModal()

  try {
    const response = await fetch(`${apiPath}?${new URLSearchParams({ key })}`, { signal: request.signal })
    const body = await responseBody(response)
    if (!response.ok || !Array.isArray(body.locales)) {
      throw new Error(body.error || 'The translations could not be loaded.')
    }
    if (!request.signal.aborted) {
      editorLocales.value = body.locales.map(locale => ({ ...locale, draft: locale.value, error: '', notice: '', saving: false }))
    }
  } catch (error) {
    if (!request.signal.aborted) editorError.value = (error as Error).message
  } finally {
    if (!request.signal.aborted) editorLoading.value = false
  }
}

function usesEnglishFallback(locale: EditableLocale) {
  return !locale.exists && locale.locale !== 'en' && englishTranslation.value?.exists && englishTranslation.value.editable
}

function localeStatus(locale: EditableLocale) {
  if (!locale.editable) return 'Conflicting key path or structured value'
  if (locale.exists) return locale.value ? 'Stored in locale file' : 'Empty translation'
  return usesEnglishFallback(locale) ? 'Uses English fallback' : 'Missing'
}

function canSave(locale: EditableLocale) {
  return locale.editable && !locale.saving && locale.draft !== locale.value
}

async function saveLocale(locale: EditableLocale) {
  if (!canSave(locale)) return

  locale.saving = true
  locale.error = ''
  locale.notice = ''
  const key = editorKey.value
  try {
    const response = await fetch(apiPath, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, locale: locale.locale, revision: locale.revision, value: locale.draft }),
    })
    const body = await responseBody(response)
    if (!response.ok) {
      if (response.status === 409 && body.current) {
        Object.assign(locale, body.current)
        const currentValue = body.current.exists ? `The current value is “${body.current.value}”.` : 'The key is currently missing.'
        throw new Error(`${body.error} ${currentValue}`)
      }
      throw new Error(body.error || 'The translation could not be saved.')
    }
    if (!body.exists || typeof body.value !== 'string' || typeof body.revision !== 'string') {
      throw new Error('The development server returned an invalid response.')
    }

    const [leaf, ...parents] = key.split('.').reverse()
    const messages = parents.reduce<Record<string, LocaleMessageValue>>(
      (nested, segment) => ({ [segment]: nested }), { [leaf]: body.value },
    )
    composer.mergeLocaleMessage(locale.locale, messages)
    Object.assign(locale, body, { draft: body.value, notice: 'Saved' })
  } catch (error) {
    locale.error = (error as Error).message
  } finally {
    locale.saving = false
  }
}
</script>

<style scoped>
.translation-key-panel {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 2147483640;
  color: #172033;
  font-family: ui-sans-serif, system-ui, sans-serif;
  font-size: 14px;
}

.translation-key-panel button,
.translation-key-panel input,
.translation-key-panel select {
  font: inherit;
}

.translation-key-panel__toggle {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-left: auto;
  padding: 8px 12px;
  color: #fff;
  background: #3730a3;
  border: 0;
  border-radius: 8px;
  box-shadow: 0 3px 12px rgb(0 0 0 / 25%);
  cursor: pointer;
}

.translation-key-panel__toggle strong {
  min-width: 24px;
  padding: 1px 6px;
  color: #312e81;
  background: #eef2ff;
  border-radius: 999px;
  text-align: center;
}

.translation-key-panel__drawer {
  display: flex;
  flex-direction: column;
  width: min(560px, calc(100vw - 32px));
  max-height: min(720px, calc(100dvh - 80px));
  margin-top: 8px;
  overflow: hidden;
  background: #fff;
  border: 1px solid #c7d2fe;
  border-radius: 10px;
  box-shadow: 0 8px 30px rgb(15 23 42 / 28%);
}

.translation-key-panel__header {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
  padding: 14px 16px;
  color: #fff;
  background: #3730a3;
}

.translation-key-panel__header strong,
.translation-key-panel__header small {
  display: block;
}

.translation-key-panel__header small {
  margin-top: 2px;
  color: #c7d2fe;
}

.translation-key-panel__close {
  padding: 0 4px;
  color: inherit;
  font-size: 24px;
  line-height: 1;
  background: transparent;
  border: 0;
  cursor: pointer;
}

.translation-key-panel__controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 8px;
  padding: 12px 16px 0;
}

.translation-key-panel__controls input,
.translation-key-panel__controls select {
  min-width: 0;
  padding: 8px 10px;
  color: #172033;
  background: #fff;
  border: 1px solid #94a3b8;
  border-radius: 6px;
}

.translation-key-panel__controls button {
  padding: 8px 12px;
  color: #fff;
  background: #4f46e5;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
}

.translation-key-panel__controls button:disabled {
  cursor: default;
  opacity: 0.5;
}

.translation-key-panel__hint,
.translation-key-panel__empty {
  margin: 10px 16px;
  color: #64748b;
  font-size: 12px;
}

.translation-key-panel__drawer ul {
  padding: 0;
  margin: 0;
  overflow-y: auto;
  list-style: none;
  border-top: 1px solid #e2e8f0;
}

.translation-key-panel__drawer li + li {
  border-top: 1px solid #e2e8f0;
}

.translation-key-panel__entry-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
}

.translation-key-panel__entry {
  display: block;
  width: 100%;
  padding: 9px 16px;
  color: inherit;
  text-align: left;
  background: #fff;
  border: 0;
  cursor: pointer;
}

.translation-key-panel__entry:hover,
.translation-key-panel__entry:focus-visible,
.translation-key-panel__copy:hover,
.translation-key-panel__copy:focus-visible {
  background: #eef2ff;
}

.translation-key-panel__copy {
  padding: 0 12px;
  color: #4338ca;
  background: #fff;
  border: 0;
  border-left: 1px solid #e2e8f0;
  cursor: copy;
}

.translation-key-panel__key-line {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.translation-key-panel__drawer code,
.translation-key-panel__value {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.translation-key-panel__drawer code {
  min-width: 0;
  padding: 0;
  color: #3730a3;
  font-weight: 700;
  background: transparent;
}

.translation-key-panel__value {
  margin-top: 2px;
  color: #475569;
  font-size: 12px;
}

.translation-key-panel__source {
  flex: none;
  padding: 2px 6px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  line-height: 1.4;
  text-transform: uppercase;
}

.translation-key-panel__source--native {
  color: #166534;
  background: #dcfce7;
}

.translation-key-panel__source--fallback {
  color: #92400e;
  background: #fef3c7;
}

.translation-key-panel__source--missing {
  color: #991b1b;
  background: #fee2e2;
}

.translation-editor {
  position: fixed;
  inset: 0;
  width: min(920px, calc(100vw - 32px));
  max-width: none;
  max-height: min(900px, calc(100dvh - 32px));
  padding: 0;
  margin: auto;
  overflow: hidden;
  color: #172033;
  font: 14px ui-sans-serif, system-ui, sans-serif;
  background: #fff;
  border: 0;
  border-radius: 10px;
  box-shadow: 0 20px 60px rgb(15 23 42 / 35%);
}

.translation-editor[open] {
  display: flex;
  flex-direction: column;
}

.translation-editor::backdrop {
  background: rgb(15 23 42 / 58%);
}

.translation-editor button,
.translation-editor input,
.translation-editor textarea {
  font: inherit;
}

.translation-editor__header {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
  padding: 14px 18px;
  color: #fff;
  background: #3730a3;
}

.translation-editor__header strong,
.translation-editor__header code {
  display: block;
}

.translation-editor__header code {
  padding: 0;
  margin-top: 3px;
  color: #e0e7ff;
  overflow-wrap: anywhere;
  background: transparent;
}

.translation-editor__header button {
  padding: 0 4px;
  color: inherit;
  font-size: 24px;
  line-height: 1;
  background: transparent;
  border: 0;
  cursor: pointer;
}

.translation-editor__summary {
  padding: 12px 18px;
  border-bottom: 1px solid #e2e8f0;
}

.translation-editor__summary p {
  margin: 0 0 10px;
  color: #475569;
  font-size: 12px;
}

.translation-editor__controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
}

.translation-editor__controls input,
.translation-editor textarea {
  min-width: 0;
  padding: 8px 10px;
  color: #172033;
  background: #fff;
  border: 1px solid #94a3b8;
  border-radius: 6px;
}

.translation-editor__controls button,
.translation-editor__save button {
  padding: 7px 12px;
  color: #fff;
  background: #4f46e5;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
}

.translation-editor__locales {
  padding: 0;
  margin: 0;
  overflow-y: auto;
  list-style: none;
}

.translation-editor__locales li + li {
  border-top: 1px solid #e2e8f0;
}

.translation-editor__locales form {
  display: grid;
  grid-template-columns: 145px minmax(0, 1fr) 150px;
  gap: 12px;
  align-items: start;
  padding: 12px 18px;
}

.translation-editor__locale-heading {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  align-items: center;
}

.translation-editor__locale-heading strong {
  font-size: 16px;
}

.translation-editor__locale-heading span {
  padding: 2px 5px;
  color: #3730a3;
  background: #e0e7ff;
  border-radius: 999px;
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
}

.translation-editor__locale-heading small {
  flex-basis: 100%;
  color: #64748b;
}

.translation-editor__locale-heading .translation-editor__missing {
  color: #92400e;
}

.translation-editor textarea {
  width: 100%;
  min-height: 64px;
  resize: vertical;
}

.translation-editor textarea:disabled {
  color: #64748b;
  background: #f1f5f9;
}

.translation-editor__save {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
  min-height: 36px;
}

.translation-editor__save small {
  overflow-wrap: anywhere;
}

.translation-editor__save button:disabled {
  cursor: default;
  opacity: 0.45;
}

.translation-editor__saved {
  color: #166534;
}

.translation-editor__error {
  color: #b91c1c;
}

.translation-editor__message {
  padding: 24px 18px;
  margin: 0;
}

@media (max-width: 620px) {
  .translation-key-panel__controls {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .translation-key-panel__controls input {
    grid-column: 1 / -1;
  }

  .translation-editor__locales form {
    grid-template-columns: 1fr;
  }

  .translation-editor__save {
    justify-content: space-between;
  }
}
</style>
