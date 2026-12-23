# Submission checklist (README)

Use this locally; do **not** fork the public tech-test repo or open issues/PRs there. Keep `out/` gitignored.

## Private repository

1. **Use this template → Create a new repository** (or push this folder to a new **private** repo). Choose **Private**. Do not use a public fork.
2. Commit deliverables: `BUGS.md`, `TEST_CASES.md`, `SQL.md`, `AI_WORKFLOW.md`, `tests/`, and optionally `.github/workflows/playwright.yml`.
3. Invite GitHub user **`aatrv`** as collaborator (Settings → Collaborators).

## Install and run tests (for email body)

```bash
npm install
npx playwright install chromium
npm test
```

`npm test` starts the app on port 3000 if needed. Known-bug tests print `x` and still count as passed; a successful run ends with `31 passed` and exit code 0.

See [`tests/README.md`](tests/README.md) for layout and expected-failure behaviour.

## Email

- **To:** almer.ibarra@rvstaffing.com  
- **CC:** maria.leon@rvstaffing.com  
- **Subject:** `QA Engineer - <Your full name>`
- **Attachments:** `BUGS.md`, `TEST_CASES.md`, `SQL.md`, `AI_WORKFLOW.md` only (no `.zip`)
- **Body:**
  - Link to your **private** repository
  - Time spent on the assessment
  - How to install and run tests (commands above)
  - Trade-offs (what you prioritized, what you would do next)

## Trade-offs recorded in this submission

- **In scope:** Cart/coupon/checkout test design; 19 bugs across orders, cart, checkout, coupons, catalog, and mobile layout; Playwright UI + API tests with `test.fail` on known defects; SQL validation with seed, post-abuse rows, and a UI stock proof using quantity > 1.
- **Deferred:** Fixing application code (out of scope); performance; full cross-browser CI matrix; automating every manual case in `TEST_CASES.md`.
- **Bonus:** GitHub Actions workflow [`.github/workflows/playwright.yml`](.github/workflows/playwright.yml).

Replace `<Your full name>` and time spent before sending.
