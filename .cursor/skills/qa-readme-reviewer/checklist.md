# README reviewer — detailed checklist

Source: [`README.md`](../../README.md). Use with [SKILL.md](SKILL.md).

## BUGS.md

- [ ] Each bug: title, severity, one-line severity rationale
- [ ] Environment (browser + viewport or API)
- [ ] Numbered reproduction steps
- [ ] Expected vs actual
- [ ] Evidence where it helps
- [ ] List ordered by severity (Critical → Low)
- [ ] No GitHub issues opened on the public template repo

## TEST_CASES.md

- [ ] Scope: cart, coupons, checkout only
- [ ] Happy path, boundaries, negatives
- [ ] Table or Gherkin — either is fine
- [ ] Short section (5–10 lines): every-PR regression vs excluded
- [ ] No requirement to cover search/sort/pagination unless README is updated

## tests/

- [ ] Framework: Playwright, Cypress, Selenium WebDriver, or pytest
- [ ] ≥ 3 UI tests
- [ ] ≥ 3 API tests
- [ ] Independent; seed via `npm run reset` and/or `POST /api/reset`
- [ ] Known-failure tests clearly marked and tied to `BUGS.md`
- [ ] Install/run commands documented for submission email (not necessarily in README)

## SQL.md

- [ ] Q1: orders where total ≠ line sum minus discount — query + result
- [ ] Q2: prove stock reduction after UI purchase — query + result
- [ ] Q3: order_items quantity ≤ 0 — query + result after cart edge attempts
- [ ] Results updated after exploratory testing where applicable

## AI_WORKFLOW.md

- [ ] Tools used and why
- [ ] 3–5 representative prompts and outcomes
- [ ] One case: AI wrong or missed something; how you caught it
- [ ] What you would not delegate to AI for QA

## Repo hygiene

- [ ] No application code fixes
- [ ] `data/store.db` not required in git (generated locally)
- [ ] Optional CI workflow only if implemented and documented
- [ ] Personal plans stay in `out/` or local notes

## Evaluation weights (submission bundle only)

| Weight | Criterion | Pass signal in bundle |
| ---: | --- | --- |
| 30% | Bugs | `BUGS.md` complete; evidence works without Postman/scripts |
| 25% | Automation | `npm test` green (with documented `test.fail`); readable layout |
| 15% | Test design | `TEST_CASES.md` scoped + PR judgment note |
| 15% | AI workflow | `AI_WORKFLOW.md` complete and honest |
| 5% | SQL | `SQL.md` three answers + results + manual repro |
| 10% | Communication | Email: repo link, hours, install/run, trade-offs (not `SUBMISSION.md` unless shipped) |

Time box 2–3 hours — flag over-investment in files graders never see.