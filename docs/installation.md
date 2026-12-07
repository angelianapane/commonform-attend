# Installation

## Local development

Install Node.js 24 and npm. On a platform supported by the embedded PostgreSQL package, run `npm ci` and `npm run db:local`. Keep the database terminal running. The helper creates a dedicated persistent loopback database on port 55432, applies migrations and generates separate runtime and migration credentials in `.local/env`.

From a second terminal:

```sh
node --env-file=.local/env --experimental-strip-types scripts/demo.ts
node --env-file=.local/env node_modules/next/dist/bin/next dev
```

Use the generated synthetic credentials in `.local/env`. For PostgreSQL installed separately, provision a restricted login and run the migrations as described in the [deployment guide](deployment.md).

## Tests and production build

With the synthetic database active:

```sh
npm run typecheck
node --env-file=.local/env node_modules/vitest/vitest.mjs run
npm run build
HOSTNAME=127.0.0.1 node --env-file=.local/env .next/standalone/server.js
```

Run the browser suite from a separate terminal after the server is ready:

```sh
npx playwright install chromium
node --env-file=.local/env node_modules/@playwright/test/cli.js test
```

Set `CAPTURE_SCREENSHOTS=1` to regenerate screenshots. Set `CHROMIUM_PATH` to use a compatible system Chromium. Use `npx playwright install --with-deps chromium` on a Linux machine that needs the browser's system libraries. Browser tests seed and mutate records in the designated synthetic database. Use a clean local database for release checks.

## Docker Compose

Install Docker with Compose v2. Create an untracked `.env` and set distinct random hex values for `POSTGRES_PASSWORD`, `WEB_PASSWORD`, and `REGISTRATION_KEY`. Generate each with `openssl rand -hex 32`. For local-only use, set `APP_ORIGIN=http://localhost:3000`. Run `docker compose up --build`. Compose binds the web app to loopback and keeps the database on its internal network.

For a team installation, use an HTTPS reverse proxy as described in the [deployment guide](deployment.md). Use a separate synthetic instance for the demo seed.


## Clean Compose recovery check

`bash scripts/test-compose.sh` exercises a fresh PostgreSQL 18 installation, backs up a synthetic workspace, restores it to a separate Compose database, revokes restored sessions, verifies sign-in and checks that RLS is active. Run it on a clean Docker host with port 3000 free and `curl`, `openssl`, and `jq` installed. It removes the two randomly named test projects when it finishes.
