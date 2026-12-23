---
name: qa-readme-reviewer
description: >-
  Reviews Pixel Market tech-test work against README.md as the sole scope contract.
  Blocks extra documents, tests, or formats not required by the brief. Use before
  creating or editing deliverables, when scope creeps (IEEE packs, catalog cases,
  Postman suites, plans in out/), or before submission push.
---

# QA README reviewer

Version: **1.0.0**

Rule is reviewer must always ensure that the read me is followed to avoid creating not desired test, documents or anything not mentioned in the read me. Read me is our bible and every section must be build according to it.

**Authority:** [`README.md`](../../README.md) at the repository root. If a file, test, or workflow is not required there, flag it as **out of scope** unless the human explicitly opts in for personal notes (for example local-only files under `out/`).

## When to run

- Before creating or extending any deliverable (`BUGS.md`, `TEST_CASES.md`, `SQL.md`, `AI_WORKFLOW.md`, `tests/`, optional `.github/workflows/`).
- After an agent or human adds tests, markdown, or tooling.
- Before submission: private repo push and email checklist.

Do **not** use QA Scribe strategy/plan/case skills to expand this brief unless the human asks for a side artifact kept out of submission.

## Review workflow

1. **Read README once per review** — especially *Product requirements*, *What to deliver*, *Out of scope*, *Submission*, *Evaluation*.
2. **Inventory changes** — list files touched or proposed (including `postman/`, `out/`, extra specs).
3. **Map each item** to a README requirement or mark **not in README**.
4. **Verdict** — Pass, Pass with warnings, or Fail (block submission).
5. **Remediation** — smallest fix: trim scope, move personal work to `out/` (gitignored), or split optional tooling from required deliverables.

## Required deliverables (only these count for grading)

| README section | Artifact | Hard rules |
| --- | --- | --- |
| §1 Bug reports | `BUGS.md` | GitHub-issue template; severity + one-line rationale; env; numbered steps; expected vs actual; evidence; **ordered by severity** |
| §2 Test design | `TEST_CASES.md` | **Cart + coupon + checkout only**; happy, boundary, negative; **5–10 lines** on PR regression vs not |
| §3 Automation | `tests/` | Playwright, Cypress, Selenium, or pytest; **≥3 UI** and **≥3 API**; isolated via `POST /api/reset` or equivalent; failing tests OK if marked and linked to `BUGS.md` |
| §4 Data validation | `SQL.md` | Three SQL questions answered **with your result** for each |
| §5 AI workflow | `AI_WORKFLOW.md` | Tools; 3–5 prompts; one AI mistake; what you would not delegate |
| Bonus | `.github/workflows/` | Start app + run tests (optional) |

Submission email and private repo steps are in README *Submission* — reviewer reminds, does not invent new attachments (four markdown files only, no zip).

## Evaluation weights (grade lens)

When advising on “highest grade,” score only what the evaluator can open from the **submission bundle**: the four markdown attachments, the private repo’s `tests/`, and whatever is required to run tests (`package.json`, Playwright config, optional `.github/workflows/`). Do **not** assume `postman/`, `scripts/`, `out/`, `SUBMISSION.md`, or `.cursor/` are visible unless the human commits them and says graders get them.

| Criterion | Weight | Reviewer checks in bundle |
| --- | ---: | --- |
| Bug finding and report quality (clarity, severity, reproducibility) | **30%** | `BUGS.md`: severity order, one-line rationale, numbered steps, expected/actual, **self-contained evidence** (curl, test name — not paths to omitted files) |
| Automation (structure, stability, assertions, readability) | **25%** | `tests/`: POM/fixtures, reset isolation, ≥3 UI + ≥3 API, clear assertions, `test.fail` linked to `BUGS.md`; `tests/README.md` or email commands to install/run |
| Test design and coverage thinking | **15%** | `TEST_CASES.md`: cart + coupon + checkout only; happy/boundary/negative; PR vs deferred note shows prioritization |
| Use of AI tools | **15%** | `AI_WORKFLOW.md`: tools, 3–5 prompts, one verified AI mistake, non-delegation |
| Data validation (SQL) | **5%** | `SQL.md`: three questions, queries, **your results**, reproducible steps without private scripts |
| Communication (submission email, README, trade-offs) | **10%** | Email body + private repo link (human); trade-offs explicit; **project `README.md` stays the template** — communication is the email, not editing template README |

Flag any reference in graded files to artifacts outside the bundle as a **communication/reproducibility** risk.

## Out of scope (fail if violated)

- Changing application code (`server.js`, `public/*`) — report and test only.
- Performance / load testing.
- Auth beyond `X-User-Id`.
- Forking the public template repo or opening PRs/issues on it.

## Product requirements oracle

Assertions in tests and bugs must align with the README requirements table (search, sort, pagination, cart, coupons, money, checkout, orders, API errors, compatibility). Do not require behaviors the table does not state. Prefer UI oracles unless the brief or intake explicitly needs HTTP-level checks.

## Common scope creep (reject or relocate)

| Drift | README says | Reviewer action |
| --- | --- | --- |
| Full-catalog / search / sort / pagination case packs | TEST_CASES = cart + coupon + checkout | Trim or move to `out/` as personal notes |
| IEEE 829 / ISO headers in submission file | Format of your choice; no standard mandated | OK lightly; do not require Scribe fields as if graded |
| `out/TECH_TEST_PLAN.md`, Xray CSV, Postman audit | Not listed | OK if gitignored / not submitted; warn if committed as if required |
| Extra markdown deliverables | Only four `.md` files in email | Flag |
| Fewer than 3 UI or 3 API tests | Minimum counts | Fail automation section |

## Review report format

Use this structure in chat:

```markdown
## README review — <date>

**Verdict:** Pass | Pass with warnings | Fail

### Aligned with README
- …

### Out of scope or missing
- …

### README section checklist
- [ ] BUGS.md
- [ ] TEST_CASES.md (scope + regression note)
- [ ] tests/ (3 UI + 3 API + reset)
- [ ] SQL.md (3 questions + results)
- [ ] AI_WORKFLOW.md
- [ ] No app code changes
- [ ] Submission rules understood

### Recommended next actions
1. …
```

## SQL.md compliance (reviewer confirms content, not just file exists)

README requires queries that answer:

1. Which orders have a `total` that does **not** equal `SUM(quantity × unit_price) − discount` of their items?
2. After you place an order through the UI, which query proves whether the stock was reduced correctly?
3. Are there any order items with a quantity ≤ 0? *(After trying to break the cart.)*

Each needs the query **and** the result you got. Reviewer checks that post-exploration reruns are documented where README implies it.

## Pointers

- Detailed file-by-file rubric: [checklist.md](checklist.md)
- Execution plan (local only, not a deliverable): `out/TECH_TEST_PLAN.md`

---

## Pre-push gate (delete this entire section before pushing)

> **Mandatory hygiene:** Remove **from this heading through the end of the file** before you `git push` submission work. This block is for local reviewer validation only; it is not part of the graded skill contract.

The reviewer skill must be able to answer **yes/no with evidence** (file path or README line):

### Scope and bible

1. Is every committed deliverable listed in README *What to deliver*?
2. Does `TEST_CASES.md` stay within **cart + coupon + checkout** (no required catalog/regression pack for search/sort/pagination)?
3. Are there **no** changes under `public/` or `server.js`?
4. Are extra artifacts (`postman/`, `out/`, voluntary standards headers) clearly **not** presented as required submission items?

### Deliverable quality gates

5. Are bugs sorted by severity with the README template fields?
6. Are there at least **3 UI** and **3 API** automated tests with reset isolation?
7. Does `TEST_CASES.md` include a **5–10 line** PR regression vs non-PR note?
8. Does `AI_WORKFLOW.md` include tools, 3–5 prompts, one AI error, and non-delegation?

### SQL (README §4)

9. Question 1 — mismatching order totals: query present + result recorded?
10. Question 2 — stock reduced after UI order: query present + result recorded?
11. Question 3 — order items with quantity ≤ 0: query present + result after cart abuse?

### Submission (README *Submission*)

12. Private repo (not a public fork); collaborator `aatrv`; email attachments = four markdown files only; body includes repo link, time spent, test commands, trade-offs?

When all are **yes** or explicitly documented as deferred in email trade-offs, delete this section, then push.