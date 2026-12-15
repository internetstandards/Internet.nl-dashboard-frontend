# dashboard_frontend

The dashboard uses Vue 3 and Vite.

## Project Setup

Use Node.js 26 and the pnpm version pinned in `package.json`. With Nix,
run `nix develop` to enter the development shell.

```sh
make setup
```

### Compile and Hot-Reload for Development

```sh
make run
```

To develop against the live API at `https://dashboard.internet.nl`, run

```sh
make run-internetnl
```

Open the `127.0.0.1` URL printed by Vite. Use a separate browser profile to keep
live session cookies separate from other local apps. **Changes affect production data.**

### Compile and Minify for Production

```sh
make build
```

### Run Unit Tests with [Vitest](https://vitest.dev/)

```sh
make test
```

### Lint with [ESLint](https://eslint.org/)

```sh
pnpm run lint
```

### Measure page and report performance

```sh
pnpm exec playwright install --only-shell chromium
pnpm run perf
```

This builds the deploy version and serves it locally. Chromium runs each page
five times with a fresh browser context, 2× CPU slowdown and a 100 ms delay per
mock API response. No backend or account is required. Compare medians on the
same machine under similar load.

The home page uses 68 public reports across four timelines. The signed-in
report uses 500 domains. `rowsMs` measures navigation to the first table row,
`fcpMs` and `lcpMs` measure first and largest contentful paint, and `filterMs`
measures input to a single matching row, including the debounce delay. `jsKB`
is the decoded JavaScript size in decimal kilobytes. The benchmark excludes
real server latency, external analytics and production network conditions.



## Translations
Translations are maintained by babeledit in the locales directory. A mapping.md is present
that helps mapping from the merged-to-js internet.nl repository values to dashboard metrics.

Use the conversion tool `python3 tools/convert_translations/main.py` to convert the .po stuff from the dashboard
backend to the frontend. This will overwrite the keys as needed and add new fields.

The new files are stored with a _updated postfix for further inspection. The files can be used to overwrite the 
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
