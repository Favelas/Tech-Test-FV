# Pixel Market — API test report (Postman collection parity)

- **Run:** 2026-12-23 (local)
- **Base URL:** `http://localhost:3000`
- **Collection:** `postman/Pixel-Market-API.postman_collection.json`
- **Harness:** `node postman/run-api-audit.mjs` → `postman/api-audit-report.json`
- **Requirements:** `README.md` product requirements table

## Executive summary

| Result | Count |
| --- | ---: |
| Checks passed (status + business rule) | 14 |
| **Violations** (expected vs actual) | **12** |
| False fails in harness only (retested in isolation) | 2 |

**Folders 1–2 (Setup, Users):** all pass.

**Folder 6 (Security):** missing `X-User-Id` correctly returns **401**. **IDOR on order by id fails** — Ana can read Ben’s order 1 with **200**.

**Data integrity:** Seed order 1 totals match line math (`$34.98`). Valid checkout reduces stock (Bubble Blasters 100→99). **Checkout allows negative totals, zero quantity lines, and $0 orders** — confirmed in API and `data/store.db`.

---

## Status code and rule violations

Expected results follow **README** and the Postman Tests tab. Actuals were observed on this run.

### Critical

| # | Folder | Endpoint | Payload / curl | Expected | Actual | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| V-01 | 6. Security | `GET /api/orders/1` | `curl -s -X GET "http://localhost:3000/api/orders/1" -H "X-User-Id: 1"` | **403** or **404** (only own orders by id) | **200** + Ben’s order body (`user_id: 2`, `ben@example.com`) | **IDOR.** List endpoint isolates users; by-id does not. |
| V-02 | 5. Checkout | `POST /api/checkout` | Reset → add id 6 qty 1 → `PATCH` qty **-1** → checkout `ana@example.com` | **4xx** (invalid cart / no negative money) | **201**, `total: -4.99`, `orderId: 2` | Paid negative amount accepted. |
| V-03 | 5. Checkout | `POST /api/checkout` | Reset → `POST /api/cart/items` `{"productId":6,"quantity":0}` → checkout | **4xx** | **201**, `total: 0`, order item **quantity 0** in DB | `order_items` row `(order_id=2, product_id=6, quantity=0)`. |

### High

| # | Folder | Endpoint | Payload / curl | Expected | Actual | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| V-04 | 3. Cart | `POST /api/cart/items` | `{"productId":12,"quantity":1}` (Paper Knights, stock 0) | **4xx** | **201**, line added, `stock: 0` on line | |
| V-05 | 3. Cart | `POST /api/cart/items` | `{"productId":7,"quantity":1}` (Starlight Courier, stock 0) | **4xx** | **201** | |
| V-06 | 3. Cart | `POST /api/cart/items` | `{"productId":6,"quantity":0}` | **4xx** | **201**, `quantity: 0` in cart | |
| V-07 | 3. Cart | `PATCH /api/cart/items/6` | `{"quantity":0}` | **4xx** | **200**, qty 0 stored | |
| V-08 | 3. Cart | `PATCH /api/cart/items/6` | `{"quantity":-1}` | **4xx** | **200**, qty -1, subtotal -4.99 | |
| V-09 | 3. Cart | `PATCH /api/cart/items/6` | `{"quantity":1.5}` | **4xx** | **200**, qty 1.5 stored | |
| V-10 | 3. Cart | `PATCH /api/cart/items/10` | Add Quiet Orbit qty 1, then `{"quantity":6}` (stock 5) | **4xx** | **200**, qty 6 stored | Isolated retest (not polluted cart). |
| V-11 | 4. Coupons | `POST /api/cart/coupon` | Cart with Quiet Orbit $100 → `{"code":"LAUNCH50"}` | **4xx** (expired 2026-10-31) | **200**, `discount: 50`, `total: 50` | |
| V-12 | 5. Checkout | `POST /api/checkout` | `{"email":""}` missing vs `{}` missing field | **400** clear message, no internals | Empty: **400** `Invalid email`. Missing field: **500** + **stack trace** in JSON | README: internal details never exposed. |

### Medium / low (behaviour gap, status in range)

| # | Folder | Endpoint | Expected | Actual | Notes |
| --- | --- | --- | --- | --- | --- |
| V-13 | 4. Coupons | `POST /api/cart/coupon` `{"code":""}` | **4xx** validation | **404** `Coupon not found` | Status is 4xx but message implies unknown code, not empty input. |

---

## Checks that passed

| Folder | Test | Actual |
| --- | --- | --- |
| 1. Setup | `GET /api/health` | 200, `status: ok` |
| 1. Setup | `POST /api/reset` | 200 |
| 2. Users | `GET /api/users` | 200; Ana Gomez id 1 |
| 3. Cart | `POST` valid add, `GET` cart, `PATCH` to qty 2 | 201 / 200 |
| 3. Cart | `DELETE /api/cart/items/6` | 200 |
| 4. Coupons | `POST SAVE10` on **clean** $100 cart | 200, discount 10, total 90 *(isolated)* |
| 4. Coupons | `DELETE /api/cart/coupon` | 200 |
| 5. Checkout | Valid checkout Bubble Blasters | 201, total 4.99 *(isolated)* |
| 5. Checkout | Empty / malformed email | 400 `Invalid email` |
| 5. Checkout | Empty cart checkout | 400 `Cart is empty` |
| 5. Orders | `GET /api/orders` as Ana (fresh seed) | 200, `[]` — no Ben order in list |
| 5. Orders | `GET /api/orders` as Ben | 200, only order 1 |
| 5. Orders | Order total = sum(lines) − discount for valid order | Pass for order 2 at $4.99 |
| 5. Checkout | Stock after valid purchase | 100 → 99 for product 6 |
| 6. Security | `GET /api/cart` without header | **401** |
| 6. Security | `GET /api/orders` without header | **401** |
| 6. Security | `GET /api/products/999999` | **404** |

---

## Postman collection vs this run (discrepancies)

| Postman request | Postman test expects | What we saw | Action |
| --- | --- | --- | --- |
| POST SAVE10 | 200 + $10 discount on $100 | **Pass** when cart has Quiet Orbit only; **fail** if cart was emptied by prior boundary tests | Run Coupons folder after **Reset** + single add; or reset inside folder. |
| POST Checkout valid | 201 | **Pass** in isolation; harness falsely failed after cart was consumed | Fixed expectation: run once per reset. |
| PATCH above stock | 4xx | First harness pass showed **404** (item missing — call order bug); **retest = 200** with qty 6 | Treat as **V-10**, not pass. |
| POST empty coupon | 4xx | **404** | Postman `within(400,499)` passes; README intent is validation (**V-13**). |
| GET Order 1 IDOR | 403/404 | **200** | Postman test **should fail** — matches **V-01**. |
| POST LAUNCH50 | 4xx | **200** | Postman test **should fail** — **V-11**. |
| Out-of-stock POST | 4xx | **201** | Postman test **should fail** — **V-04**, **V-05**. |

---

## Integrity queries (spot check)

After exploratory calls, `data/store.db` contained:

- `order_items` with `quantity <= 0` (e.g. order 2, product 6, qty 0).
- Orders with `total` 0 and negative-line-driven totals possible via **V-02**.

Re-run `SQL.md` queries after `npm run reset` before submission if you need a clean baseline screenshot.

---

## How to reproduce

```bash
npm start
node postman/run-api-audit.mjs
```

Or import the collection and run all folders with environment **Pixel Market Local** (run **Setup** first).

Defects are also filed in `BUGS.md`.