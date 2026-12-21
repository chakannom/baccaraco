# Baccaraco client

Run `npm ci --ignore-scripts` and `npm start` using Node 24.15+ (24.x) and npm
10/11. Open <http://127.0.0.1:4200>. The backend must run separately on port 8080.
The included proxy forwards `/api` requests to it.

The client has account/recovery screens, a felt-style practice table, a paginated
chip ledger, and an administrator view. Select a chip, add it to the wager, then
choose a bet to reserve and deal in one action. Undo and double controls adjust
the wager; interrupted reservations can still be resumed or cancelled.
Cards are rendered locally from their rank and suit; no card-image download is
needed. Authentication uses HttpOnly session cookies. Session storage holds only
reservation retry commands. Recovery codes are displayed in memory and are not
saved by the client.

```sh
npm run build
npx playwright install chromium
npm test -- --watch=false
```

Production output is `dist/baccaraco`, including `index.html` directly in that
directory. API requests use same-origin `/api/` paths. The supplied Nginx
configuration serves browser routes and proxies API requests.

Tests use Vitest with Playwright Chromium and share `build:development` with the
development server. Install Chromium once with the command above. An existing
Chrome installation can be selected using `CHROME_BIN`. Production and tests use
Angular's default zoneless change detection. The development server uses Vite
through Angular CLI.

Do not remove `3rdpartylicenses.txt` or `assets/legal/` from a deployment.
See the root [English README](../README.md), [한국어 README](../README.ko.md),
and [third-party notices](../THIRD_PARTY_NOTICES.md) for details.
Application code authored for Baccaraco is [MIT-licensed](../LICENSE); the
Baccaratio reference and any retained or adapted material are attributed under
CC BY 4.0 in the notices. Dependency licenses remain separate.

Builds copy the canonical root `LICENSE` and `THIRD_PARTY_NOTICES.md` into
`assets/legal/LICENSE` and `assets/legal/THIRD_PARTY_NOTICES.md`. Edit the root
documents when updating notices; no manually synchronized copies are needed.
The npm build, start, watch, test, and ng scripts run `scripts/sync-legal.mjs`
first. Run `npm run legal:sync` before invoking Angular CLI directly.

Repository-wide formatting and Git hooks are managed by the root `package.json`.
Run `npm ci` from the repository root to install that tooling and enable Husky.
Run `npm run format`, `npm run format:check`, or `npm run lint:staged` from the
root. The frontend install and Docker build do not install repository tooling.
