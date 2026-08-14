# AgencyPush Desktop

Internal time tracker for AgencyPush staff.

v1: sign in → pick a task → start/stop a timer → sync time entries.

Not in scope: screenshots, idle/activity monitoring, GPS, app-usage tracking.

## Dev setup

Requires Node 22+ and npm.

```bash
git clone <this-repo>
cd agencypush-desktop
npm install
npm test
npm run dev
```

`npm run dev` uses the **mock API**. Sign in with any email that contains `@` and a password of at least 6 characters (for example `haroon@abc.com` / `password123`). About 12% of mock calls fail on purpose so retries can be exercised.

The auth token is stored in the OS keychain (keytar). It is never written to `electron-store`, files, or logs.

Unpackaged builds skip the live update feed so `npm run dev` does not contact production.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Run the app with the mock API |
| `npm test` | Unit tests (`node:test`) |
| `npm run build:mac` | arm64 `.dmg` + `latest-mac.yml` into `dist/` (`--publish never`) |
| `npm run build:win` | x64 NSIS `.exe` + `latest.yml` into `dist/` (`--publish never`) |
| `npm run release:entry` | Print a `releases.json` entry from `package.json` + `dist/` filenames. Does **not** write `releases.json`. |

## Manual release procedure

1. Bump `version` in `package.json`.
2. `git tag vX.Y.Z && git push --tags` (CI builds both platforms).
3. Download the CI artifacts (`macos` and `windows`).
4. `npm run release:entry` → prepend the printed block to `releases.json` in the Laravel repo (`public/download/releases.json`).
5. Maintainer manually FTPs installers + `latest*.yml` to `public_html/download/` and deploys `releases.json` via the normal Laravel deploy flow.
6. Open https://app.agencypush.com/download in a browser and verify the new version number and working download links.

The agent never runs step 5. If those commands are needed, they belong to the maintainer only.

Mac auto-update does not work until builds are signed and notarized. Windows SmartScreen warnings remain until Trusted Signing is configured.

## Known dev-mode quirks

- Mock API fails about 12% of calls so retries can be exercised. After a successful task-list load, Back uses the in-session cache and does not refetch. **Try again** on the error state (and Sign out) force a new fetch. Time-entry sync still uses the 12% failure rate.
- Persistence of the offline queue across a full app restart has not been manually verified. Unit tests cover re-instantiation from the same store.
