import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

export function backendPath() {
  const candidates = process.env.DASHBOARD_BACKEND_PATH
    ? [process.env.DASHBOARD_BACKEND_PATH]
    : ['../Internet.nl-dashboard', '../test2/Internet.nl-dashboard']
  const backend = candidates
    .map((path) => resolve(path))
    .find((path) => existsSync(resolve(path, 'requirements.txt')))
  if (!backend)
    throw new Error(
      'Set DASHBOARD_BACKEND_PATH to the backend checkout before setting up browser tests.',
    )
  return backend
}
