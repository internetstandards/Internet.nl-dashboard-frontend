# dashboard_frontend

This template should help get you started developing with Vue 3 in Vite.

## Project Setup

Enter the project Nix environment before installing dependencies or running tools:

```sh
nix develop
pnpm install --frozen-lockfile
```

The existing direnv integration (`.envrc`) loads the same shell. Nix provides Node
22, pnpm, Chromium, Python 3.13, uv and the native libraries needed by browser
tests. Playwright is a project dependency pinned to the version of Nix's browser
bundle. There is no dependency on Homebrew Node, a system Chrome installation,
global npm packages or a separately installed Python environment.

pnpm's store/cache and uv's cache live under `.cache/` in this checkout. pnpm's
automatic download of a different package-manager version is disabled. When
updating Playwright, update the Nix browser bundle and the package version together;
the browser test launcher checks that they match.

### Compile and Hot-Reload for Development

```sh
make run
```

Use `make run-internetnl` for the production backend at `https://dashboard.internet.nl`,
or `make run-acc-internetnl` for acceptance at `https://acc.dashboard.internet.nl`.
These commands override the backend URL for that run; `.env.development` stays unchanged.
Restart the development server when switching targets, then open `http://localhost:5173`.
The remote targets bind to localhost and proxy `/api` through Vite so CSRF and
session cookies belong to the local frontend. The proxy maps cookies to the local
HTTP server, retains HttpOnly/SameSite protection and uses verified HTTPS upstream.
Cookies have a separate name per backend locally, preventing another localhost
app or development port from resetting an in-progress login. The proxy restores
the original cookie names upstream, and both API clients use the matching local
CSRF cookie.
Django still checks the CSRF token and the browser's original Origin header.
Passkeys registered on the real dashboard remain tied to that dashboard's origin.
Set `DASHBOARD_DEVTOOLS=1` to opt into the development toolbar; it is off by default
so it does not add unrelated controls to the interface or accessibility audits.

Some deployed backends predate the Allauth dashboard-account adapter. In these
remote development modes only, authenticated sessions missing the adapter's
account fields obtain them from the older `/api/v1/session/status` endpoint.
Updated backends skip this request; production builds never use this bridge.
Account IDs always come from the backend, separately from Allauth user IDs.

### Interface and routes

The main application uses Vuetify at the existing dashboard URLs. Open `/design`
for the component overview and skin selector; it is intentionally absent from
the navigation menus. Old `/design/...` bookmarks redirect to the corresponding
application paths and retain their query strings and fragments. The Profile menu
contains notification, metric and authentication settings, plus English/Dutch
and System/Light/Dark options matching dev3. The Internet.nl and unbranded Material
skins both support light and dark mode. Appearance is remembered locally; the URL
can also select it, for example `/domains?skin=internetnl&mode=dark` or
`/domains?skin=neutral&mode=light`.

Sign in with an existing dashboard account. The interface uses the existing API,
CSRF handling and Django Allauth session; account changes and scan requests are
real. Imports support CSV, XLSX, XLS and ODS. There is no example-data mode.
Older backends without the domain-batch API use their direct import workflow;
the interface hides batch history and offers explicit add/import actions instead
of promising a review step that the backend cannot provide.

The interface includes list creation/settings/deletion, expandable domain tables,
separate domain search and searchable multi-tag filters, selection, domain editing/deletion,
bulk tags, staged imports with rejected
row corrections and explicit replacement confirmation, import history, discovery,
exports and scan requests. `/scans` includes scan progress, history and
confirmed cancellation. `/reports` opens account reports or published
reports. Shared links use `/shared/report/<code>` and support access codes,
report comparison, chart downloads, metric categories, result filters and detail
dialogs. `/published/<account>` and `/latest/<list>/<web|mail>` use
the existing public-report APIs. `/home` is the public homepage and
`/demo` (also `/tour`) is the feature tour with screenshot dialogs.
`/signup` is the dashboard/API access request form; `/account/signup`
is Allauth registration and respects the backend's registration policy.
`/unsubscribe` prefills email links and requires confirmation before sending.
English and Dutch translations share the dashboard's
language preference. List settings separate list configuration from sharing and
use a full-screen dialog on phones and tablets.

Administrators also have `/switch-account`, `/add-user`,
`/usage-statistics`, `/action-statistics` and
`/user-statistics`. The Admin menu and these pages require the Allauth
session's superuser flag. Switching accounts refreshes the Allauth session, so
subsequent requests use the selected account ID. This covers dashboard admin
features; Django's admin interface is separate.

`/settings/notifications` covers notification preferences and personal
details. `/settings/web_metrics` and `/settings/mail_metrics` save
account-wide report preferences, which also apply to the interface's private
reports. `/profile/*` links have equivalent application routes.

Authentication supports the existing `/account/*` links. Authenticated settings
use `/profile/authentication/*`; `/profile/notifications`, `/profile/web_metrics`
and `/profile/mail_metrics` select the Notifications, Metrics and Authentication
tabs and their sub-tabs. Connected providers remain available at their existing
direct URL, without a settings navigation entry. Authentication covers: login/logout, email addresses and
verification, password changes and recovery (links or codes), email-code login,
provider signup/callbacks/connections, reauthentication, TOTP, recovery codes and
WebAuthn/passkeys. Configured providers are shown automatically. Login return
paths and pending Allauth flows stay within the application. Email-delivered links
still use the backend's configured `HEADLESS_FRONTEND_URLS`; their equivalent
`/account/...` paths accept the same keys. Disabled registration/code/passkey
options follow the existing backend configuration.

`/domains/upload` opens the import dialog. Numbered domain-list links and three-report comparison
URLs are supported. `/beta` and `/dev` lead to the existing design
component page.

TanStack Query manages list, scan, report and admin queries. It refreshes data
after changes, polls active scans and clears the previous account's cache when
the session changes. Domain details and mutations retain the existing transport
and workflows. Shared report access codes are kept in the current tab's session
storage after successful access; they are never placed in URLs or query keys.

`index.html` and the compatibility entry `design.html` load the same Vuetify
application in `src/design/`; Bootstrap styles and the old interface are absent
from the production bundle. The supplied nginx fallback serves all application
paths. A wider TypeScript or transport migration remains outside this change.

Home and Reports group results by list and scan type, with score trends and
pagination within each group. Account trends use the compact timeline API.
Domain, scan and report filters are encoded in URL query parameters and restored
on reload or browser navigation. The scans menu shows the running count using
the same cached query as the scan monitor. The footer has an intrinsic height,
and the document background matches it during overscroll.

The Internet.nl skin takes its palette, logos and Montserrat headings from the
[dev3 redesign](https://github.com/internetstandards/Internet.nl/tree/bikkelhart-redesign-dev3/frontend).
Assets are self-hosted in `public/design-assets/`, including Montserrat's OFL
licence. The neutral appearance omits the logos and branded typography. Both
appearances adjust text/status colours for contrast and update `theme-color` for
browser chrome.

Browser checks in `e2e/` cover the main interface, original route compatibility,
authentication and imports, and
include Axe audits, all four appearances, mobile/tablet layouts and real API writes against the disposable test
database. Authentication tests use disposable users, an in-memory mail backend and
a browser virtual authenticator. Both task brokers remain local to the test process.
Inside the Nix shell, run:

```sh
pnpm setup:e2e
pnpm test:e2e
make build
pnpm test:preview
```

To check the development proxy against remote cookie attributes, run
`DASHBOARD_E2E_REMOTE_COOKIES=1 pnpm test:e2e e2e/session.spec.js`.
The disposable backend then sets Secure cookies scoped to a different domain.

Setup locates the backend in `../Internet.nl-dashboard` or
`../test2/Internet.nl-dashboard`; use `DASHBOARD_BACKEND_PATH` for another source
checkout. It installs that backend's pinned requirements into
`.cache/e2e-python`, using Nix's Python and uv. It never uses the backend's virtual
environment or development database. The Chromium executable comes directly from
the project's Nix browser bundle, with no executable-path override or browser
download needed. `test:preview` checks the production build with intercepted API
fixtures and does not require a backend.

### Type-Check, Compile and Minify for Production

```sh
make build
```

### Run Unit Tests with [Vitest](https://vitest.dev/)

```sh
pnpm run test:unit
```

### Lint with [ESLint](https://eslint.org/)

```sh
pnpm run lint
```

## Translations

Translations are maintained by babeledit in the locales directory. A mapping.md is present
that helps mapping from the merged-to-js internet.nl repository values to dashboard metrics.

Use the conversion tool `python3 tools/convert_translations/main.py` to convert the .po stuff from the dashboard
backend to the frontend. This will overwrite the keys as needed and add new fields.

The new files are stored with a \_updated postfix for further inspection. The files can be used to overwrite the
original en.json file. Doing so will also add the files to babeledit for auto-translation. So open the files with
babeledit afterwards and pre-translate them.

# Deployment

## On staging

`/usr/local/bin/dashboard-frontend-update`

## For live

1: make promote_staging_to_live on this repo
2: on the server: `/usr/local/bin/dashboard-frontend-update`

### Customize configuration

See [Configuration Reference](https://cli.vuejs.org/config/).

# Deployment:

## Step 1: make new image from this repository

make image
make push_image

## Step 2: on the server run the update

/usr/local/bin/dashboard-frontend-update

# Testing a build locally:

```sh
make build
cd dist && python -m http.server 7777
```
