# Pixel Market — automated tests (Playwright)

## Requirements

- **Node.js** 22.13 or later
- Dependencies from the repository root: `npm install`

## Install browsers

```bash
npx playwright install chromium
```

## Start the app

`npm test` starts the server via `playwright.config.ts` (`webServer` → `npm start` on port 3000) if it is not already running. You do not need to start the app first. You can also run the app yourself:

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

Some tests call `test.fail()` because they assert README behaviour while documenting open defects in [`BUGS.md`](../BUGS.md):

- **BUG-01** order-by-id ownership
- **BUG-02** / **BUG-03** / **BUG-05** invalid checkout
- **BUG-04** stock reduced by quantity
- **BUG-06** / **BUG-07** cart API boundaries
- **BUG-08** UI quantity rules
- **BUG-09** multi-line coupon math
- **BUG-10** expired `LAUNCH50`
- **BUG-11** missing email 4xx / no stack
- **BUG-12** / **BUG-13** / **BUG-14** catalog search, price sort, pagination
- **BUG-16** cart counter after Remove
- **BUG-19** subtotal two decimals

On a defective build those tests **fail as expected**. The list reporter prints `x` for them. The run still exits **0** and should end with **31 passed**. Each expected failure is its own test so later assertions still run.

## Structure

| Path | Purpose |
| --- | --- |
| `fixtures/base.fixture.ts` | Reset + `StoreClient` + page objects |
| `api/` | HTTP contract tests |
| `ui/` | Catalog, cart, coupon, checkout flows |
| `pages/` | Page object locators (`data-testid`) |
| `helpers/money.ts` | USD formatting helpers |
