---
name: run-merbleu
description: Build, run, and drive the MerBleu threat-report IOC platform (Next.js + SQLite). Use when asked to start or run MerBleu, log in, upload a threat report PDF, check IOC extraction, take a screenshot of the UI, smoke-test a change in the real app, or run its lint/type checks.
---

MerBleu is a Next.js 16 app: log in, upload a threat report PDF, and it extracts
IP / domain / URL / hash / CVE indicators for review. Start the dev server, then
drive it with the Playwright script `.claude/skills/run-merbleu/driver.mjs`,
which logs in, uploads a generated sample PDF, checks the extracted IOCs,
approves one, and screenshots every step.

All paths below are relative to the repo root.

## Prerequisites

Node 22 and npm 10 (tested with v22.23.5 / 10.9.9). No apt packages are needed.
`better-sqlite3` v13 ships a prebuilt `linux-x64.node`, so nothing compiles.
The driver needs Playwright with Chromium. In the Claude cloud container it's
preinstalled globally (`/opt/node-tools/node_modules/playwright`, browsers in
`/opt/pw-browsers`). Don't add it to `package.json`.

## Setup

```bash
npm ci
```

There are no required env vars for local runs. `SESSION_SECRET` falls back to a
dev default. On first request the app creates `data/merbleu.db` and
`data/uploads/` (gitignored) and seeds the login `analyst` / `changeme123`.

## Run (agent path)

```bash
# start the dev server in the background and wait until it serves
(npm run dev > /tmp/merbleu-dev.log 2>&1 &)
timeout 90 bash -c 'until curl -s -o /dev/null http://localhost:3000/login; do sleep 1; done'

# drive the full flow: login, dashboard, upload, IOC check, approve
node .claude/skills/run-merbleu/driver.mjs
```

The output ends with `PASS - screenshots in /tmp/merbleu-shots` and exit code 0.
On failure it prints `FAIL: <step>` and exits with 1. Failures include an
expected IOC missing, a noise value (private IP, `report.pdf`) leaking through,
and any browser console error.

Screenshots go to `/tmp/merbleu-shots/`:
`01-login`, `02-dashboard`, `03-new-report-filled`, `04-report-detail`,
`05-after-approve` (.png), plus `sample-report.pdf`. Open them with the Read
tool to check them.

| flag | what it does |
|---|---|
| `--url http://localhost:3100` | target another server (default `http://localhost:3000`) |
| `--out DIR` | screenshot/PDF directory (default `/tmp/merbleu-shots`) |
| `--user U --pass P` | login (default `analyst` / `changeme123`) |
| `--pdf-only` | only write the sample PDF (defanged IOCs and noise) and exit |

To cover a new UI path, edit the driver. It's plain Playwright
(`page.fill`/`click`/`waitForURL`), with a `shot(page, name)` helper.

Stop the server:

```bash
fuser -k -TERM 3000/tcp   # the npm wrapper exits with the server
```

### API with curl

```bash
curl -s -c /tmp/mb.jar -H 'content-type: application/json' \
  -d '{"username":"analyst","password":"changeme123"}' localhost:3000/api/auth/login
curl -s -b /tmp/mb.jar -F file=@/tmp/merbleu-shots/sample-report.pdf -F title="curl smoke" \
  localhost:3000/api/reports          # -> {"id":N,"indicator_count":7}
```

Without the cookie, `/api/reports` returns 401.

### Direct invocation (no server)

Most logic changes land in `src/lib/ioc.ts` (extraction) or `src/lib/pdf.ts`.
Node 22 strips the TypeScript types, so you can import these files directly:

```bash
node --no-warnings -e 'import("./src/lib/ioc.ts").then(m=>{for(const i of m.extractIndicators("C2 185[.]220[.]101[.]45 hxxps://bad[.]top/x 192.168.0.1 CVE-2023-1234 report.pdf")) console.log(i.type, i.value)})'
# url http://bad.top/x / domain bad.top / ip 185.220.101.45 / cve CVE-2023-1234

node --no-warnings -e 'import("./src/lib/pdf.ts").then(async m=>{const r=await m.extractPdfText(require("fs").readFileSync("/tmp/merbleu-shots/sample-report.pdf"));console.log(r.numPages, JSON.stringify(r.text.slice(0,120)))})'
```

This only works for files that use relative imports. Anything that imports
`@/...` (the routes, `reports.ts`) needs the running app.

## Production build

```bash
npm run build
(PORT=3100 npm start > /tmp/merbleu-prod.log 2>&1 &)
timeout 60 bash -c 'until curl -s -o /dev/null localhost:3100/login; do sleep 1; done'
node .claude/skills/run-merbleu/driver.mjs --url http://localhost:3100 --out /tmp/merbleu-prod-shots
fuser -k -TERM 3100/tcp
```

## Run (human path)

`npm run dev`, then open http://localhost:3000 and press Ctrl-C to stop.

## Test

There is no test suite. The checks are:

```bash
npm run lint        # eslint, clean on main
npx tsc --noEmit    # clean on main
```

The driver is the functional smoke test.

## Gotchas

- **`lsof` finds nothing here.** `lsof -ti:3000 -sTCP:LISTEN` prints nothing in
  the Claude container even while the server is listening, so a kill based on
  it silently does nothing. The old server keeps answering, and a new
  `npm run dev` moves to another port. Use `fuser 3000/tcp` to check and
  `fuser -k -TERM 3000/tcp` to stop. `ss` isn't installed.
- **Playwright can't find Chromium in a stripped env.** Without
  `PLAYWRIGHT_BROWSERS_PATH`, launch fails with `Executable doesn't exist at
  /root/.cache/ms-playwright/...`. The driver falls back to `/opt/pw-browsers`.
  Don't run `npx playwright install`.
- **ESM `import "playwright"` fails** with `ERR_MODULE_NOT_FOUND`, even though
  `require('playwright')` works. The global install is found through `NODE_PATH`,
  which ESM ignores. The driver loads it with `createRequire`. Keep that line.
- **Playwright screenshots cause a React hydration-mismatch error.** By default
  `page.screenshot` injects `caret-color: transparent` into inputs. If that
  happens before hydration (the login page), React logs a mismatch on
  `style`. The driver passes `caret: "initial"`. Keep that, or you get a false
  "console error" failure.
- **Dev and prod share `data/merbleu.db`.** Report ids keep growing across runs
  (`/reports/1`, `/2`, ...) and the dashboard counts pile up. For a clean
  slate, stop the server and run `rm -rf data`. The seed user is only created
  when the `users` table is empty.
- **The secure cookie still works on http://localhost.** `npm start` sets the
  session cookie with `secure` (NODE_ENV=production), but Chromium and curl
  both treat localhost and 127.0.0.1 as secure. Plain http on a non-local
  host would drop it.
- **The Next dev-tools "N" badge** sits over the bottom-left logout link in dev
  screenshots. It's not a layout bug, and it's gone in `npm start`.
- **The sample PDF is made by Chromium's `page.pdf()`,** so it needs no fixture
  file or PDF library. Its text holds defanged IOCs (`185[.]220[.]101[.]45`,
  `hxxp://`) that `refang()` must restore.

## Troubleshooting

- **`browserType.launch: Executable doesn't exist at /root/.cache/ms-playwright/...`**:
  `PLAYWRIGHT_BROWSERS_PATH` is unset. The driver now sets it. In your own
  scripts, `export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`.
- **`⨯ Another next dev server is already running. ... Run kill <pid>`** in
  `/tmp/merbleu-dev.log`: an old server is still on 3000, and the driver is
  testing it. Run `fuser -k -TERM 3000/tcp`, not `lsof`.
- **`Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'playwright'`**: an ESM
  import was used. Use `createRequire(import.meta.url)("playwright")`, as the
  driver does.
- **`FAIL: 1 console error(s)` with "A tree hydrated but some attributes ...
  caret-color"**: a screenshot call without `caret: "initial"`.
- **`[MODULE_TYPELESS_PACKAGE_JSON] Warning`** when you import `src/lib/*.ts`
  directly: this is harmless. Add `--no-warnings`.
