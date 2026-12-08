import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import './check-browser-toolchain.mjs'
import { backendPath } from './e2e-backend.mjs'

const backend = backendPath()
const requirements = resolve(backend, 'requirements.txt')
if (!existsSync(requirements)) {
  throw new Error(
    'Set DASHBOARD_BACKEND_PATH to the backend checkout before running pnpm setup:e2e.',
  )
}
const environment = resolve('.cache/e2e-python')
const python = resolve(environment, 'bin/python')
const stamp = resolve(environment, '.requirements.sha256')
const basePython = process.env.DASHBOARD_E2E_BASE_PYTHON
if (!basePython?.startsWith('/nix/store/'))
  throw new Error('Enter the project Nix shell before setting up browser tests.')
const digest = createHash('sha256')
  .update(readFileSync(requirements))
  .update(basePython)
  .digest('hex')
function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status || 1)
}
mkdirSync('.cache', { recursive: true })
if (!existsSync(python) || !existsSync(stamp) || readFileSync(stamp, 'utf8') !== digest) {
  run('uv', ['venv', '--clear', '--python', basePython, '--no-managed-python', environment])
  run('uv', ['pip', 'sync', '--python', python, requirements])
  writeFileSync(stamp, digest)
}
console.log(
  `Browser tests are ready. Backend source: ${backend}. Python dependencies: ${environment}.`,
)
