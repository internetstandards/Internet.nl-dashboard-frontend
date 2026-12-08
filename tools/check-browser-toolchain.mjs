import { createRequire } from 'node:module'
import { existsSync, realpathSync } from 'node:fs'

const require = createRequire(import.meta.url)
const { version } = require('@playwright/test/package.json')
const { chromium } = require('@playwright/test')
const fail = (message) => {
  console.error(message)
  process.exit(1)
}

if (!realpathSync(process.execPath).startsWith('/nix/store/')) {
  fail('Run browser tests through the project Nix shell: nix develop -c pnpm test:e2e')
}
if (version !== process.env.PLAYWRIGHT_VERSION) {
  fail(
    `Playwright ${version} does not match the Nix browser bundle (${process.env.PLAYWRIGHT_VERSION || 'not set'}). Enter nix develop and run pnpm install.`,
  )
}
if (
  !process.env.PLAYWRIGHT_BROWSERS_PATH?.startsWith('/nix/store/') ||
  !existsSync(chromium.executablePath())
) {
  fail(
    'The project Nix browser bundle is unavailable. Enter nix develop before running browser tests.',
  )
}
