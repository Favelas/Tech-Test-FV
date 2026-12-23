# Pixel Market — bug log

Status: Ready for submission — 18 defects from manual requirements pass (23 Dec 2026), API probes, UI smoke, Playwright specs, and `SQL.md`. Ordered by severity (Critical → Low).

## Manual requirements overview (quick pass)

Legend: **Fail** → logged below; **Pass** → no defect filed for that slice.

| README area | Result | Notes / bug IDs |
|---|---|---|
| Users (`X-User-Id`, switch user) | **Pass** | Per-user carts; user selector works in UI |
| Search (title/developer, partial, case-insensitive) | **Fail** | Lowercase/partial case fails — **BUG-12** |
| Sorting (title A–Z / Z–A) | **Pass** | API order matches locale sort |
| Sorting (price numeric, top rated) | **Partial** | Price — **BUG-13**; top rated — **Pass** |
| Pagination (6/page, each product once) | **Fail** | Duplicates across pages — **BUG-14** |
| Cart (qty ≥ 1, ≤ stock, OOS) | **Fail** | API/UI OOS add blocked in UI; API allows OOS and bad qty — **BUG-06**–**BUG-08**, **BUG-05** |
| Cart counter (total units) | **Fail** | Stale after **Remove** — **BUG-16** |
| Coupons (% of **whole** subtotal, expiry, case) | **Fail** | % on first line — **BUG-09**; expired — **BUG-10**; case — **Pass**; empty code — **BUG-15** |
| Money (USD 2 decimals, `total = subtotal − discount`) | **Partial** | API cart math OK; UI subtotal — **BUG-17** |
| Checkout (email, stock − qty) | **Fail** | Stock decrement / oversell — **BUG-04**, **BUG-05**; bad email — **Pass**; missing email — **BUG-11**; negative/zero qty — **BUG-02**, **BUG-03** |
| Orders (own only, list + by id) | **Partial** | List scoped — **Pass**; by id — **BUG-01** |
| API errors (4xx, no internals) | **Fail** | Missing email — **BUG-11** |
| Compatibility (375px+) | **Fail** | Cart/checkout fixed width > viewport — **BUG-18** (desktop Chrome/Firefox/Safari not fully matrix-tested) |

## BUG-01: Any user can read another user’s order by ID (IDOR)
- **Severity:** Critical — exposes another customer’s email, lines, and totals; breaks the “only their own orders” rule.
- **Environment:** API — `http://localhost:3000`

**Steps to reproduce**
1. `POST /api/reset`
2. `GET /api/orders/1` with header `X-User-Id: 1` (Ana Gomez). Ben Carter owns seed order 1.

**Expected:** HTTP 403 or 404; no order payload for another user.
**Actual:** HTTP 200 with Ben’s order (`user_id: 2`, `ben@example.com`, total $34.98, line items).
**Evidence:** `curl -s -X GET "http://localhost:3000/api/orders/1" -H "X-User-Id: 1"` — Playwright: `tests/api/orders-idor.spec.ts` (expected failure, **BUG-01**)

## BUG-02: Checkout completes with a negative cart total
- **Severity:** Critical — creates an order with a negative charged amount.
- **Environment:** API

**Steps to reproduce**
1. `POST /api/reset`
2. `POST /api/cart/items` with `X-User-Id: 1`, body `{"productId":6,"quantity":1}`
3. `PATCH /api/cart/items/6` with `{"quantity":-1}`
4. `POST /api/checkout` with `{"email":"ana@example.com"}`

**Expected:** HTTP 4xx; no order created.
**Actual:** HTTP 201, `total: -4.99`, `orderId` returned.
**Evidence:** Repeat steps 1–4; response body includes `"total": -4.99`. Playwright: `tests/api/cart-negative.spec.ts` (expected failure, **BUG-02** / **BUG-07**)

## BUG-03: Checkout creates order lines with quantity zero (and $0 total)
- **Severity:** Critical — corrupts order data and inventory rules.
- **Environment:** API

**Steps to reproduce**
1. `POST /api/reset`
2. `POST /api/cart/items` with `{"productId":6,"quantity":0}`
3. `POST /api/checkout` with `{"email":"ana@example.com"}`

**Expected:** HTTP 4xx at cart or checkout (quantity must be ≥ 1).
**Actual:** HTTP 201, `total: 0`; `order_items` has `quantity: 0` for product 6.
**Evidence:** `SQL.md` question 3 after this flow; `data/store.db` order_items id 3

## BUG-04: Checkout reduces product stock by one unit, not by purchased quantity
- **Severity:** Critical — README requires stock to drop by the quantity bought; selling five units but decrementing stock by one breaks inventory and enables overselling.
- **Environment:** API — `http://localhost:3000` (checkout + `GET /api/products/:id`); verified 2026-12-23 after `POST /api/reset`

**Steps to reproduce**
1. `POST /api/reset`
2. `POST /api/cart/items` with `X-User-Id: 1`, body `{"productId":6,"quantity":5}` (Bubble Blasters, seed stock **100**).
3. `POST /api/checkout` with `{"email":"ana@example.com"}` → **201**.
4. `GET /api/products/6`.

**Expected:** Stock **95** (100 − 5).
**Actual:** Stock **99** (only **1** unit removed). Same pattern for other quantities (e.g. checkout with quantity **2** leaves stock at **99** instead of **98**).
**Evidence:** Node probe 2026-12-23; compare `order_items.quantity` on the new order with the change in `products.stock`.

## BUG-05: Checkout completes when cart quantity exceeds available stock
- **Severity:** Critical — fulfils orders for more units than exist on hand; pairs with weak cart validation (PATCH/POST above stock).
- **Environment:** API

**Steps to reproduce**
1. `POST /api/reset`
2. `POST /api/cart/items` with `X-User-Id: 1`, body `{"productId":10,"quantity":6}` (Quiet Orbit, seed stock **5**).
3. `POST /api/checkout` with `{"email":"ana@example.com"}`.

**Expected:** HTTP **4xx**; no order; stock unchanged.
**Actual:** HTTP **201**; order total **$600** for quantity **6**; product stock becomes **4** (see **BUG-04** for decrement logic).
**Evidence:** `curl` flow above; also `POST /api/cart/items` with `{"productId":10,"quantity":10}` → **201** with quantity **10** in cart before checkout.

## BUG-06: Out-of-stock products can be added via API
- **Severity:** High — README forbids API adds when stock is 0; enables invalid purchases.
- **Environment:** API

**Steps to reproduce**
1. `POST /api/reset`
2. `POST /api/cart/items` with `{"productId":12,"quantity":1}` (Paper Knights, stock 0)
   Or `{"productId":7,"quantity":1}` (Starlight Courier, stock 0)

**Expected:** HTTP 4xx with a clear message.
**Actual:** HTTP 201; item appears in cart with `stock: 0` on the line.
**Evidence:** `curl -s -X POST "http://localhost:3000/api/cart/items" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{\"productId\":12,\"quantity\":1}"`

## BUG-07: Cart accepts invalid quantities (0, negative, fractional, above stock)
- **Severity:** High — breaks cart invariants and enables BUG-02/03.
- **Environment:** API

**Steps to reproduce**
1. `POST /api/reset`; add product 6 with quantity 1.
2. `PATCH /api/cart/items/6` with `{"quantity":0}` → **200**, qty 0 stored.
3. Repeat with `{"quantity":-1}` → **200**, negative subtotal.
4. Repeat with `{"quantity":1.5}` → **200**, fractional qty.
5. Reset; add Quiet Orbit (id 10); `PATCH` with `{"quantity":6}` when stock is 5 → **200**, qty 6 stored.
6. Reset; `POST /api/cart/items` with `{"productId":10,"quantity":10}` when stock is 5 → **201**, qty **10** stored.

**Expected:** Each PATCH/POST returns HTTP 4xx; quantity stays a whole number ≥ 1 and ≤ stock.
**Actual:** HTTP 200/201 with invalid quantities persisted.
**Evidence:** `tests/api/cart-negative.spec.ts` (expected failure); curl examples for OOS product 12 and PATCH quantity `0` / `-1` / `1.5` in **TC-CART-006** / **BUG-07** steps

## BUG-08: POST /api/cart/items accepts quantity 0
- **Severity:** High — same as PATCH boundary; enables zero-qty checkout.
- **Environment:** API

**Steps to reproduce**
1. `POST /api/reset`
2. `POST /api/cart/items` with `{"productId":6,"quantity":0}`

**Expected:** HTTP 4xx.
**Actual:** HTTP 201; cart line has `quantity: 0`, `total: 0`.
**Evidence:** `curl -s -w "\nHTTP:%{http_code}" -X POST "http://localhost:3000/api/cart/items" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{\"productId\":6,\"quantity\":0}"`

## BUG-09: Coupon discount applies to the first line only, not the whole cart subtotal
- **Severity:** High — README requires the percentage off the **entire** cart subtotal; shoppers with multiple items are under- or over-charged vs the stated coupon.
- **Environment:** API + UI coupon apply (`POST /api/cart/coupon`); verified 2026-12-23 after `POST /api/reset`

**Steps to reproduce**
1. `POST /api/reset`
2. Add two different products, e.g. `POST /api/cart/items` `{"productId":6,"quantity":1}` and `{"productId":13,"quantity":1}` → subtotal **$10.98**.
3. `POST /api/cart/coupon` with `{"code":"WELCOME5"}` (or `SAVE10` on a multi-line cart).

**Expected:** Discount = **5%** (or **10%**) of **$10.98** (e.g. **$0.55** / **$1.10** with normal rounding).
**Actual:** `discount` equals the percent of the **first** line only (e.g. **$0.25** = 5% × **$4.99**; multi-line `SAVE10` on subtotal **$15.97** gives **$1.00** ≈ 10% × **$9.98** from the first product, not **~$1.60** of **$15.97**).
**Evidence:** Node probe `multi SAVE10` / `WELCOME5` two-SKU cart 2026-12-23; UI shows the same totals after **Apply**.

## BUG-10: Expired coupon LAUNCH50 is accepted
- **Severity:** High — README states it expired 2026-10-31; wrong discount applied.
- **Environment:** API

**Steps to reproduce**
1. `POST /api/reset`
2. `POST /api/cart/items` with Quiet Orbit (id 10), quantity 1
3. `POST /api/cart/coupon` with `{"code":"LAUNCH50"}`

**Expected:** HTTP 4xx; discount remains 0.
**Actual:** HTTP 200; `coupon: LAUNCH50`, `discount: 50`, `total: 50` on $100 subtotal.
**Evidence:** `curl ... -d '{"code":"LAUNCH50"}'`

## BUG-11: Missing email on checkout returns 500 and exposes stack trace
- **Severity:** High — README requires 4xx and no internal details; this leaks server paths.
- **Environment:** API

**Steps to reproduce**
1. `POST /api/reset`; add any item to cart for user 1.
2. `POST /api/checkout` with body `{}` (no `email` field).

**Expected:** HTTP 400 with message like invalid email; no stack.
**Actual:** HTTP 500; JSON includes `stack` with `server.js` path and `trim` TypeError.
**Evidence:** `curl -s -w "\nHTTP:%{http_code}" -X POST "http://localhost:3000/api/checkout" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{}"` (HTTP **500** with stack trace in body today)

## BUG-12: Catalog search — title and developer matching is case-sensitive
- **Severity:** High — README requires case-insensitive search; shoppers who type lowercase (common on mobile) get zero results even when a matching game exists.
- **Environment:** UI — catalog search box (`GET /api/products?search=`); verified API 2026-12-22 after `POST /api/reset`

**Steps to reproduce**
1. `POST /api/reset` (or `npm run reset`) so the catalog is at seed data.
2. Open `http://localhost:3000` and focus the catalog search field, **or** call the products API directly.
3. Search for `rust` (all lowercase).
4. Repeat with `Rust` (capital R), or search developer `gearbox` vs `Gearbox`.

**Expected:** Partial, case-insensitive matches on **title or developer** (e.g. `rust` returns *Rust & Rivets*; `gearbox` returns the same game via developer *Gearbox Indie*). The UI shows matching product card(s), not “No games found.”
**Actual:** Lowercase `rust` returns **no products** (`total: 0`); UI shows “No games found.” `Rust` returns one product (*Rust & Rivets*, id 11). Same pattern for developer: `gearbox` → `total: 0`; `Gearbox` → `total: 1`.
**Evidence:** `curl -s "http://localhost:3000/api/products?search=rust"` → `"total":0`; `curl -s "http://localhost:3000/api/products?search=Rust"` → `"total":1` with title `Rust & Rivets`. Developer: `search=gearbox` → 0; `search=Gearbox` → 1.

## BUG-13: Catalog sorting — price low→high / high→low sorts as text, not numeric
- **Severity:** High — README requires **numeric** price sort; wrong order hides cheap games and misranks expensive ones, directly affecting browse-and-buy decisions.
- **Environment:** UI — sort control “Price low → high” / “Price high → low”; API `sort=price&order=asc|desc`. Verified 2026-12-22 after reset.

**Steps to reproduce**
1. `POST /api/reset`; open the catalog (default 6 items per page).
2. Choose **Price low → high** (UI) or `GET /api/products?sort=price&order=asc&pageSize=6`.
3. Note the first rows on page 1 and whether cheaper items (e.g. $4.99) appear before more expensive ones (e.g. $12.49, $100.00).
4. Go to page 2 and confirm the cheapest games are not stranded on later pages.
5. Repeat with **Price high → low** (`order=desc`).

**Expected:** Prices ordered numerically. Low→high example near the top: $0.99, then $4.99, $5.99, $7.49, $9.99, $12.49 … then $100.00 last. High→low is the reverse. No cheaper product appears after a more expensive one in the same sort.
**Actual:** Order follows **string/lexical** comparison, not numeric. Low→high page 1 shows: *Rust & Rivets* **$0.99**, then *Quiet Orbit* **$100.00** (second), then *Deep Tide* **$12.49** — $100.00 is listed before $12.49. *Bubble Blasters* (**$4.99**) appears on **page 2**, after items priced $19.99–$39.99. High→low shows the same class of error (e.g. $9.99 before $100.00 while $4.99 sorts near the bottom).
**Evidence:** Page 1 (`sort=price&order=asc`): Rust & Rivets $0.99 | Quiet Orbit $100.00 | Deep Tide $12.49 | … Page 2 includes Bubble Blasters $4.99. Full list via `curl -s "http://localhost:3000/api/products?sort=price&order=asc&pageSize=50"` shows $100.00 immediately after $0.99 and $4.99 near the end.

## BUG-14: Catalog pagination — the same product appears on more than one page
- **Severity:** High — README requires each product **exactly once** across pages; duplicates inflate the catalog count and confuse users (including which page to add from).
- **Environment:** UI — catalog paging (6 per page); API `page` + `pageSize=6`. Reproduces on multiple sort modes. Verified 2026-12-22 after reset.

**Steps to reproduce**
1. `POST /api/reset`; open the catalog with 6 items per page.
2. With default sort (title A→Z), walk pages 1 and 2 and note any title that appears twice (e.g. *Mushroom Mayhem*).
3. Select **Price low → high**, go to pages 1 and 2, and check *Paper Knights*.
4. Optionally compare product ids across pages: `GET /api/products?page=1&pageSize=6` and `page=2` for the same `sort`/`order`.

**Expected:** Union of all pages contains each product id **once**; `total` matches distinct games; advancing pages never repeats a card.
**Actual:** Duplicates appear on adjacent pages. **Title A→Z:** product id **9** (*Mushroom Mayhem*) is on **page 1 and page 2**. **Price low→high:** product id **12** (*Paper Knights*, $19.99) is on **page 1 and page 2** (same title and price on both). Similar overlap occurs for other sort/order combinations (e.g. price asc also duplicates id 12; title Z→A duplicates id 2).
**Evidence:** Default sort — page 1 ends with *Mushroom Mayhem*; page 2 starts with *Mushroom Mayhem*. Price asc — page 1 lists *Paper Knights*; page 2 lists *Paper Knights* again before *Velvet Noir*. API: collect ids from `page=1` and `page=2` with `sort=price&order=asc` → id `12` in both responses.

## BUG-15: Coupons — empty coupon code returns 404 “Coupon not found”
- **Severity:** Medium — request is rejected, but HTTP 404 and “not found” imply a wrong code rather than invalid input (should be 400-level validation).
- **Environment:** API — `POST /api/cart/coupon`

**Steps to reproduce**
1. `POST /api/cart/coupon` with `{"code":""}`

**Expected:** HTTP 400 with a validation-style message.
**Actual:** HTTP 404, `{"error":"Coupon not found"}`.
**Evidence:** `curl -s -w "\nHTTP:%{http_code}" -X POST "http://localhost:3000/api/cart/coupon" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{\"code\":\"\"}"`

## BUG-16: Cart header counter stays wrong after removing the last line (UI)
- **Severity:** Medium — README requires the cart counter to show total units; a stale count misleads shoppers about what is in the cart.
- **Environment:** UI — Chrome (Cursor embedded browser), desktop viewport; `http://localhost:3000`; verified 2026-12-23 after `POST /api/reset`

**Steps to reproduce**
1. Open the store; add any in-stock game from the catalog (e.g. Bubble Blasters).
2. Confirm the header shows **Cart (1)** (or the correct unit count).
3. Open the cart panel and click **Remove** on that line.

**Expected:** Line disappears and the header updates to **Cart (0)** (or the new unit sum).
**Actual:** The line is removed from the panel but the header still shows the **previous** count (e.g. **Cart (2)** after remove when the API cart is empty).
**Evidence:** `public/app.js` — `removeItem` calls `renderCart` but not `updateCount`; browser check after Remove: empty `cart-items`, badge unchanged.

## BUG-17: Cart subtotal in the panel can omit the second decimal (UI)
- **Severity:** Low — README asks for amounts in USD with exactly two decimals; subtotal/total lines are inconsistent (`total` uses `money()`, subtotal does not).
- **Environment:** UI — cart drawer; same as **BUG-16**

**Steps to reproduce**
1. `POST /api/reset`; add product **11** (*Rust & Rivets*, **$0.99**) to the cart with quantity **10** (API: `POST /api/cart/items` `{"productId":11,"quantity":10}` or repeated **Add to cart**).
2. Open the cart and read the **Subtotal** row (`#subtotal` / `data-testid="subtotal"`).

**Expected:** **$9.90**
**Actual:** **$9.9** — `renderCart` sets `$('subtotal').textContent = '$' + subtotal` without `toFixed(2)` (see `public/app.js`; `total`/`discount` use `money()`).
**Evidence:** `0.99 * 10` → display `$9.9` vs required `$9.90`.

## BUG-18: Cart drawer is wider than a 375px viewport (mobile compatibility)
- **Severity:** Medium — README calls for mobile viewports ≥ **375px**; the fixed-width cart/checkout cannot fit without horizontal overflow or clipped controls.
- **Environment:** UI — Chrome (Cursor embedded browser) at **375×812** device metrics; `http://localhost:3000`

**Steps to reproduce**
1. Open the store at a **375px** wide viewport (device toolbar or responsive mode).
2. Add any in-stock game; open **Cart**.

**Expected:** Cart, totals, coupon, and checkout fields fit the viewport; no horizontal scroll or unreadable clipping.
**Actual:** `.cart` is **520px** wide and `.checkout` is **480px** wide (`public/styles.css`) with **no** `@media` rules — wider than the viewport, so the drawer overflows on phones.
**Evidence:** Screenshot at 375px width (`page-2026-12-23T04-24-28-605Z.png` in local browser captures); CSS lines 19 and 29 in `public/styles.css`.