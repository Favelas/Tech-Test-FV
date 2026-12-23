# Pixel Market — automated tests (Playwright)

## Requirements

- **Node.js** 22.13 or later
- Dependencies from the repository root: `npm install`

## Install browsers

```bash
npx playwright install chromium
```

## Start the app

Tests start the server via `playwright.config.ts` (`webServer` → `npm start` on port 3000). You can also run the app yourself:

```bash
npm start
```

Each spec resets the database through `POST /api/reset` in `tests/fixtures/base.fixture.ts` before running.

## Run tests

```bash
npm test                 # full suite (API + UI)
npm run test:smoke       # @smoke only
npx playwright test tests/api
npx playwright test tests/ui
npx playwright show-report   # after a run with failures
```

## Expected failures

Some tests call `test.fail()` because they assert correct behaviour while documenting open defects in [`BUGS.md`](../BUGS.md) (for example **BUG-01**, **BUG-04**–**BUG-06**, **BUG-09**, **BUG-10**). On a defective build those tests **fail as expected** and the run still exits **0**.

## Structure

| Path | Purpose |
| --- | --- |
| `fixtures/base.fixture.ts` | Reset + `StoreClient` + page objects |
| `api/` | HTTP contract tests |
| `ui/` | Catalog, cart, checkout flows |
| `pages/` | Page object locators (`data-testid`) |
| `helpers/money.ts` | USD formatting helpers |