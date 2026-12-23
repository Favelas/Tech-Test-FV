# Pixel Market — how AI was used

**Status:** Ready for reviewer sign-off. Every prompt below maps to a real Cursor session on this repository (22–23 Dec 2026). I did not paste model-generated severities, SQL results, or API outcomes into `BUGS.md` / `SQL.md` until I reproduced them locally (curl, UI, Playwright, or `data/store.db` queries).

**What graders receive:** Email attachments — `BUGS.md`, `TEST_CASES.md`, `SQL.md`, `AI_WORKFLOW.md` only. Private repo adds those files plus `tests/`, `package.json`, and Playwright config to run automation. Auxiliary tooling (Postman, local plans, reviewer skills) was not part of that bundle; evidence in the four files stands without it.

## Summary

AI accelerated scaffolding, API exploration, and first drafts. I kept **`README.md` as the contract**: deliverables, time box, and out-of-scope rules. When a chat produced work outside the brief (full-catalog test specs, ISO document headers, extra “deliverables”), I either trimmed the file, moved notes under gitignored `out/`, or added a **README reviewer skill** so the next pass catches drift before submission.

## Tools

| Tool | What it was for | Why this tool |
| --- | --- | --- |
| **Cursor (Grok)** | Multi-file edits, reading `README.md`, `public/app.js`, and `data/store.db`, drafting markdown deliverables, Playwright POM/fixtures, Postman collection JSON, and the `qa-readme-reviewer` skill. | Full repo and running app on one machine; could reset seed, hit APIs, and correct drafts in the same loop. |
| **Personal QA Scribe skills** (`qa-scribe-cases`, etc.) | Early `TEST_CASES.md` structure (technique labels, traceability habits). | Familiar templates—but **not** a substitute for the tech-test README, which asks for a simpler cart/coupon/checkout pack. |
| **Postman + Node harness** | `postman/Pixel-Market-API.postman_collection.json`, `run-api-audit.mjs`, `API_TEST_REPORT.md`. | Fast folder-by-folder API sweep; violations were triaged into `BUGS.md` with curl/Postman names as evidence. |
| **Python (one-off)** | Inspecting `data/store.db` schema and seed baseline for `SQL.md` before dedicated SQL client runs. | Confirmed table/column names before locking queries in `SQL.md`. |
| **Playwright** | UI/API automation under `tests/` (fixtures, page objects, `StoreClient`). | README allows Playwright; AI generated skeleton and specs; I run `npm test` / `npm run test:smoke` to verify. |

Auxiliary artifacts (`out/TECH_TEST_PLAN.md`, `postman/`, `.cursor/skills/`) support the work but are **not** listed in README *What to deliver* unless I explicitly include them in the private repo for convenience only.

---

## Representative prompts

### 1. Initialise the submission pack

**Prompt (paraphrased from first session):** Read the repo documentation. As lead QA, create `BUGS.md` (README issue template), `TEST_CASES.md` (cart, coupon, checkout), `SQL.md` (three validation questions), `AI_WORKFLOW.md`, and a Playwright + TypeScript skeleton with page objects, `@smoke`, and a base fixture that resets via `/api/reset`.

**What came back:** File tree, severity guidance in `BUGS.md`, cart-flow cases, SQL query shells with seed baseline notes, Playwright config (`workers: 1`), `StoreClient`, catalog/cart pages, and one smoke test.

**What I kept:** Layout, reset fixture, and oracles tied to the README product table. I ran seed SQL checks locally before trusting “no rows” wording.

---

### 2. Phased execution plan (local only)

**Prompt:** Add a gitignored file plan to complete all README tasks in phases, and keep progress updated.

**What came back:** `out/TECH_TEST_PLAN.md` with phases 0–6 (baseline, bugs, cases, automation, SQL, AI doc, submission), checkboxes, dependency diagram, and progress log.

**What I kept:** The phase order and checklist against README sections. The plan stays in `out/` (gitignored) so it never looks like a fifth graded deliverable.

---

### 3. Postman collection and full API audit

**Prompt (later session):** Generate a Postman collection for all README API areas; then run all folders against `http://localhost:3000`, flag status/business-rule violations, IDOR on orders, and integrity issues; document endpoint, payload, expected vs actual.

**What came back:** Importable `postman/Pixel-Market-API.postman_collection.json`, environment file, `run-api-audit.mjs`, `api-audit-report.json`, and `API_TEST_REPORT.md` with 12 violations on top of passing setup/users checks.

**What I kept:** Violations that reproduced in isolation (IDOR, negative checkout, OOS add, expired coupon, stack trace on bad email). I promoted them into `BUGS.md` ordered by severity with curl or Postman request names as evidence—not every harness quirk without a human re-run.

---

### 4. Catalog bugs from manual exploration

**Prompt:** As QA expert, document three UI defects (case-sensitive search, numeric price sort, pagination duplicate) in `BUGS.md` with README format and area in the title; refine steps and severity.

**What came back:** Draft bug blocks with steps and API/UI oracles aligned to the requirements table.

**What I kept:** Wording after I verified in the browser/API (e.g. lowercase `rust` → no games; `$100.00` before `$12.49` on price sort; **Paper Knights** on more than one page). These became **BUG-12**–**BUG-14**; they belong in the bug log even though `TEST_CASES.md` stays cart/coupon/checkout-only.

---

### 5. README compliance reviewer

**Prompt:** Build a reviewer skill so every artifact follows README only; add a pre-push question list (delete that block before push). Then run `/qa-readme-reviewer` on the repo.

**What came back:** `.cursor/skills/qa-readme-reviewer/` (checklist, scope-creep table, SQL gate questions) and a **Fail** review listing gaps: automation counts, incomplete `SQL.md` post-runs, empty AI workflow.

**What I kept:** The skill as a guardrail before edits; the review findings as my punch list (e.g. finish `AI_WORKFLOW.md`, paste SQL Q2/Q3 after runs, complete Playwright API/UI minimums).

---

## Where the AI was wrong or missed something

### Case: `TEST_CASES.md` grew beyond README §2

| | |
| --- | --- |
| **What I asked** | A “comprehensive” `TEST_CASES.md” covering auth/IDOR, search/sort/pagination, cart, coupons, and checkout, with Gherkin and IEEE-style case fields (a follow-on prompt in the same evening). |
| **What the tool did** | Loaded **qa-scribe-cases**, expanded the file to **~57 cases** across five areas (TC-AUTH, TC-CAT, …), added ISO/IEEE document control, a traceability matrix, and started an **`out/TC-Pixel-Market-pack.csv`** for Xray. |
| **What I observed instead** | README *What to deliver* §2 only requires test design for **cart + coupon + checkout**, plus a **5–10 line** PR regression note—not a full catalog/auth specification or standards pack. |
| **How I noticed** | I re-read README §2 and sent an explicit correction: scope is cart/coupon/checkout only. The later **qa-readme-reviewer** run flagged the same drift if it recurred. |
| **What I changed** | Replaced the comprehensive file with the current **`TEST_CASES.md`** (Cart / Coupons / Checkout + PR note). Left catalog/auth coverage in **`BUGS.md`** and manual/Postman exploration, not in the graded test-design doc. Optional CSV/plan material stays under **`out/`**. Added the reviewer skill rule: do not use QA Scribe generators to expand this brief unless the output stays out of submission. |

**Lesson:** For timed tech tests, the model optimises for “thorough QA” by default. The human has to anchor every document to a **single sentence in the README** before accepting a large diff.

### Case: quantity-1 stock check marked SQL Q2 as Pass

| | |
| --- | --- |
| **What I asked** | Draft `SQL.md` question 2 and a UI stock test after checkout. |
| **What the tool did** | Bought **Hollow Lantern** quantity **1**, saw stock 25 → 24, and wrote **Pass**. The matching Playwright assertion was `stockBefore - 1`. |
| **What I observed instead** | README requires stock to drop by the **quantity purchased**. Buying 1 unit cannot distinguish “minus quantity” from the real bug “minus one”. A later API buy of Bubble Blasters quantity **5** left stock **99**, not **95**. |
| **How I noticed** | I re-ran checkout with quantity greater than 1 and compared `order_items.quantity` with the stock delta. The quantity-1 Pass was the wrong oracle. |
| **What I changed** | `SQL.md` Q2 now uses a UI purchase of Quiet Orbit quantity **2**. The stock tests assert `stockBefore - quantity` and are marked `test.fail()` for **BUG-04**. |

---

## What I will not delegate to AI

- **Defect calls and severity** — The model can draft GitHub-issue text *after* I reproduce on a fresh seed (`POST /api/reset`). Critical vs High for money, stock, and order isolation stays with me.
- **Money oracles** — Half-up to two decimals for percentage discounts (see **TC-CPN-008**). I do not let the model match whatever the app returns if README math says otherwise.
- **“Product bug” before execution** — A red test or a Postman fail is a lead; `BUGS.md` gets an entry only after steps match the report.
- **Final `data/store.db` reads** — AI may draft SQL; pass/fail is the result set I run (including post–cart-abuse reruns for question 3).
- **PR vs nightly regression scope** — README asks for judgment in `TEST_CASES.md`; that cut is a release trade-off, not a generic “automate everything” list.
- **Application fixes** — README forbids changing `server.js` / `public/*`. AI suggestions to patch the store are out of scope.
- **Submission communication** — Private repo, collaborator invite, email body (time spent, install/run commands, trade-offs) must be accurate in my own words.

---

## Verification habits used with AI output

1. **Reset-first** — `npm run reset` or `POST /api/reset` before UI steps, API curls, or Playwright specs.
2. **README table as oracle** — Expected behaviour in bugs/cases cites the product requirements row, not paraphrased memory.
3. **Reviewer pass before push** — Run `qa-readme-reviewer` when a deliverable changes; remove the skill’s temporary pre-push section from `SKILL.md` only when preparing the submission push (per local hygiene note in that file).