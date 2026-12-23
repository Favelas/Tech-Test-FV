# Pixel Market — bug log

Status: Ready for submission — 19 defects from a requirements pass on 23 Dec 2026 (UI, API, Playwright, `SQL.md`). Ordered by severity (Critical → Low). Duplicate cart-quantity reports were merged.

## Requirements overview

| README area | Result | Bug IDs |
|---|---|---|
| Users (`X-User-Id`, switch user) | **Partial** | Carts isolate; orders panel stays stale after switch — **BUG-18** |
| Search (title/developer, partial, case-insensitive) | **Fail** | **BUG-12** |
| Sorting (title A–Z / Z–A) | **Pass** | |
| Sorting (price numeric, top rated) | **Partial** | Price — **BUG-13**; top rated — **Pass** |
| Pagination (6/page, each product once) | **Fail** | **BUG-14** |
| Cart (qty ≥ 1, ≤ stock, OOS) | **Fail** | API — **BUG-06**, **BUG-07**; UI qty — **BUG-08**; UI OOS add is blocked |
| Cart counter (total units) | **Fail** | **BUG-16** |
| Coupons (% of whole subtotal, expiry, case) | **Fail** | **BUG-09**, **BUG-10**; case — **Pass**; empty code — **BUG-15** |
| Money (USD 2 decimals, `total = subtotal − discount`) | **Partial** | UI subtotal — **BUG-19** |
| Checkout (email, stock − qty) | **Fail** | **BUG-02**–**BUG-05**, **BUG-11** |
| Orders (own only, list + by id) | **Fail** | By id — **BUG-01**; list API scoped; UI list stale — **BUG-18** |
| API errors (4xx, no internals) | **Fail** | **BUG-11** |
| Compatibility (375px+) | **Fail** | **BUG-17** |

## BUG-01: Any user can read another user’s order by ID (IDOR)
- **Severity:** Critical — exposes another customer’s email, lines, and totals; breaks the “only their own orders” rule.
- **Environment:** API — `http://localhost:3000`

**Steps to reproduce**
1. `POST /api/reset`
2. `GET /api/orders/1` with header `X-User-Id: 1` (Ana Gomez). Ben Carter owns seed order 1.

**Expected:** HTTP 403 or 404; no order payload for another user.  
**Actual:** HTTP 200 with Ben’s order (`user_id: 2`, `ben@example.com`, total $34.98, line items).  
**Evidence:**
```bash
curl -s -X GET "http://localhost:3000/api/orders/1" -H "X-User-Id: 1"
```
Playwright expected failure: `tests/api/orders-idor.spec.ts` — `GET /api/orders/:id returns 4xx when another user requests the order` (**BUG-01**).

## BUG-02: Checkout completes with a negative cart total
- **Severity:** Critical — creates an order with a negative charged amount.
- **Environment:** API — `http://localhost:3000`

**Steps to reproduce**
1. `POST /api/reset`
2. `POST /api/cart/items` with `X-User-Id: 1`, body `{"productId":6,"quantity":1}`
3. `PATCH /api/cart/items/6` with `{"quantity":-1}`
4. `POST /api/checkout` with `{"email":"ana@example.com"}`

**Expected:** HTTP 4xx; no order created.  
**Actual:** HTTP 201, `total: -4.99`, `orderId` returned. Stock also drops by 1 (see **BUG-04**).  
**Evidence:**
```bash
curl -s -X POST "http://localhost:3000/api/reset"
curl -s -X POST "http://localhost:3000/api/cart/items" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{\"productId\":6,\"quantity\":1}"
curl -s -X PATCH "http://localhost:3000/api/cart/items/6" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{\"quantity\":-1}"
curl -s -X POST "http://localhost:3000/api/checkout" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{\"email\":\"ana@example.com\"}"
```
Playwright expected failure: `tests/api/checkout-invalid.spec.ts` — `rejects checkout when cart quantity is negative` (**BUG-02**).

## BUG-03: Checkout creates order lines with quantity zero (and $0 total)
- **Severity:** Critical — writes a $0 order and a zero-quantity `order_items` row.
- **Environment:** API — `http://localhost:3000`

**Steps to reproduce**
1. `POST /api/reset`
2. `POST /api/cart/items` with `X-User-Id: 1`, body `{"productId":6,"quantity":0}`
3. `POST /api/checkout` with `{"email":"ana@example.com"}`
4. Query `order_items` (`SQL.md` question 3) **before** the next reset.

**Expected:** HTTP 4xx at cart or checkout (quantity must be ≥ 1).  
**Actual:** HTTP 201, `total: 0`; `order_items` stores `quantity: 0` for product 6. Stock still drops by 1.  
**Evidence:** `SQL.md` question 3, zero-qty row after step 3. Playwright expected failure: `tests/api/checkout-invalid.spec.ts` — `rejects checkout when cart quantity is zero` (**BUG-03**).

## BUG-04: Checkout reduces product stock by one unit, not by purchased quantity
- **Severity:** Critical — README requires stock to drop by the quantity bought; selling five units and decrementing stock by one breaks inventory.
- **Environment:** API and UI — `http://localhost:3000`

**Steps to reproduce**
1. `POST /api/reset`
2. `POST /api/cart/items` with `X-User-Id: 1`, body `{"productId":6,"quantity":5}` (Bubble Blasters, seed stock **100**).
3. `POST /api/checkout` with `{"email":"ana@example.com"}` → **201**.
4. `GET /api/products/6`.
5. UI equivalent: buy Quiet Orbit quantity **2** and compare catalog stock / `SQL.md` question 2.

**Expected:** Stock **95** (100 − 5). UI Quiet Orbit: stock **3** (5 − 2).  
**Actual:** Stock **99** (only **1** unit removed). UI Quiet Orbit quantity 2 leaves stock **4**.  
**Evidence:**
```bash
curl -s "http://localhost:3000/api/products/6"
```
`SQL.md` question 2 after a UI purchase of quantity 2. Playwright expected failure: `tests/api/checkout.spec.ts` — `reduces stock by the quantity purchased` (**BUG-04**); `tests/ui/stock-after-purchase.spec.ts` (**BUG-04**).

## BUG-05: Checkout completes when cart quantity exceeds available stock
- **Severity:** Critical — fulfils orders for more units than exist on hand.
- **Environment:** API and UI — `http://localhost:3000`

**Steps to reproduce**
1. `POST /api/reset`
2. `POST /api/cart/items` with `X-User-Id: 1`, body `{"productId":10,"quantity":6}` (Quiet Orbit, seed stock **5**).
3. `POST /api/checkout` with `{"email":"ana@example.com"}`.
4. UI equivalent: add Quiet Orbit, set quantity **6**, place order with `ana@example.com`.

**Expected:** HTTP **4xx**; no order; stock unchanged.  
**Actual:** HTTP **201**; order total **$600.00** for quantity **6**; product stock becomes **4** (see **BUG-04**). UI shows **Order #… placed!** and **4 left**.  
**Evidence:**
```bash
curl -s -X POST "http://localhost:3000/api/cart/items" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{\"productId\":10,\"quantity\":6}"
curl -s -X POST "http://localhost:3000/api/checkout" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{\"email\":\"ana@example.com\"}"
```
Playwright expected failure: `tests/api/checkout-invalid.spec.ts` — `rejects checkout when quantity exceeds stock` (**BUG-05**).

## BUG-06: Out-of-stock products can be added via API
- **Severity:** High — README forbids API adds when stock is 0.
- **Environment:** API — `http://localhost:3000`

**Steps to reproduce**
1. `POST /api/reset`
2. `POST /api/cart/items` with `X-User-Id: 1`, body `{"productId":12,"quantity":1}` (Paper Knights, stock 0).
3. Repeat with product **7** (Starlight Courier, stock 0).

**Expected:** HTTP 4xx with a clear message; cart unchanged.  
**Actual:** HTTP 201; item appears in cart with `stock: 0`. Checkout of that line later returns **409** `… is out of stock`, so the add rule is broken even though checkout still blocks fulfilment. UI **Add to cart** stays disabled for stock 0.  
**Evidence:**
```bash
curl -s -w "\nHTTP:%{http_code}" -X POST "http://localhost:3000/api/cart/items" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{\"productId\":12,\"quantity\":1}"
```
Playwright expected failure: `tests/api/cart-negative.spec.ts` — `rejects out-of-stock add with 4xx` (**BUG-06**).

## BUG-07: Cart API accepts invalid quantities (0, negative, fractional, above stock)
- **Severity:** High — breaks cart invariants and enables **BUG-02**, **BUG-03**, and **BUG-05**.
- **Environment:** API — `http://localhost:3000`

**Steps to reproduce**
1. `POST /api/reset`; `POST /api/cart/items` `{"productId":6,"quantity":0}` → **201**, qty 0 stored.
2. Reset; add product 6 qty 1; `PATCH /api/cart/items/6` `{"quantity":0}` → **200**.
3. `PATCH` `{"quantity":-1}` → **200**, negative subtotal.
4. `PATCH` `{"quantity":1.5}` → **200**, fractional qty. Isolated `POST` with `quantity: 1.5` also returns **201**.
5. Reset; add Quiet Orbit (id 10); `PATCH` `{"quantity":6}` when stock is 5 → **200**.
6. Reset; `POST /api/cart/items` `{"productId":10,"quantity":10}` when stock is 5 → **201**.

**Expected:** Each PATCH/POST returns HTTP 4xx; quantity stays a whole number ≥ 1 and ≤ stock.  
**Actual:** HTTP 200/201 with invalid quantities persisted.  
**Evidence:** Playwright expected failures in `tests/api/cart-negative.spec.ts` (**BUG-07**): POST quantity 0, POST quantity −1, PATCH invalid quantities, POST above stock.

## BUG-08: Cart UI accepts quantity 0, negative, and above stock
- **Severity:** High — the same cart invariants fail in the shopper UI, including a negative counter and negative total.
- **Environment:** UI — Chromium, desktop 1280×720; `http://localhost:3000`

**Steps to reproduce**
1. `POST /api/reset`; open the store as Ana Gomez.
2. Add *Rust & Rivets*; open **Cart**; set quantity **0**; blur the field.
3. Set quantity **−1**; blur.
4. Reset; add *Quiet Orbit* (stock **5**); set quantity **6**; blur.

**Expected:** Error; quantity stays a whole number ≥ 1 and ≤ stock; counter stays ≥ 0.  
**Actual:** Quantity **0** is stored, counter **0**, subtotal **$0**. Quantity **−1** is stored, header shows **Cart (−1)**, total **$−0.99**. Quiet Orbit quantity **6** is stored, counter **6**, total **$600.00**.  
**Evidence:** Playwright expected failures in `tests/ui/cart-quantity.spec.ts` (**BUG-08**).

## BUG-09: Coupon discount applies to the first line only, not the whole cart subtotal
- **Severity:** High — README requires the percentage off the entire cart subtotal; multi-item carts are charged the wrong total.
- **Environment:** API + UI — `POST /api/cart/coupon`

**Steps to reproduce**
1. `POST /api/reset`
2. Add Quiet Orbit and Velvet Noir: `{"productId":10,"quantity":1}` and `{"productId":14,"quantity":1}` → subtotal **$121.50**.
3. `POST /api/cart/coupon` with `{"code":"SAVE10"}`.
4. UI equivalent: same two games, apply **SAVE10**.

**Expected:** Discount **$12.15** (10% of **$121.50**); total **$109.35**.  
**Actual:** Discount **$10.00** (10% of the first line **$100.00** only); total **$111.50**.  
**Evidence:**
```bash
curl -s -X POST "http://localhost:3000/api/cart/coupon" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{\"code\":\"SAVE10\"}"
```
Playwright expected failure: `tests/api/coupons.spec.ts` — `SAVE10 discounts the whole multi-line subtotal` (**BUG-09**).

## BUG-10: Expired coupon LAUNCH50 is accepted
- **Severity:** High — README states `LAUNCH50` expired on 2026-10-31; a 50% discount is still applied.
- **Environment:** API + UI — `http://localhost:3000`

**Steps to reproduce**
1. `POST /api/reset`
2. Add Quiet Orbit (id 10), quantity 1.
3. `POST /api/cart/coupon` with `{"code":"LAUNCH50"}`.
4. UI: apply **LAUNCH50** in the cart panel.

**Expected:** HTTP 4xx; discount remains 0; total **$100.00**.  
**Actual:** HTTP 200; `coupon: LAUNCH50`, `discount: 50`, `total: 50`. UI shows **Coupon LAUNCH50 applied** and total **$50.00**.  
**Evidence:**
```bash
curl -s -w "\nHTTP:%{http_code}" -X POST "http://localhost:3000/api/cart/coupon" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{\"code\":\"LAUNCH50\"}"
```
Playwright expected failures: `tests/api/coupons.spec.ts` — `rejects expired LAUNCH50` (**BUG-10**); `tests/ui/coupon-checkout.spec.ts` — `rejects expired LAUNCH50 in the cart` (**BUG-10**).

## BUG-11: Invalid checkout email can return 500 and expose a stack trace
- **Severity:** High — README requires 4xx and no internal details; missing or non-string email leaks server internals.
- **Environment:** API — `http://localhost:3000`

**Steps to reproduce**
1. `POST /api/reset`; add any item to the cart for user 1.
2. `POST /api/checkout` with body `{}` (no `email` field).
3. Reset; add an item; `POST /api/checkout` with `{"email":123}`.

**Expected:** HTTP 400 with a clear message; no stack, no file path.  
**Actual:** Missing `email` → HTTP **500**, body includes `Cannot read properties of undefined (reading 'trim')` and a `stack` with `server.js`. Numeric email → HTTP **500** with a `stack`. Empty string `""` correctly returns **400** `Invalid email`.  
**Evidence:**
```bash
curl -s -w "\nHTTP:%{http_code}" -X POST "http://localhost:3000/api/checkout" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{}"
```
Playwright expected failure: `tests/api/checkout-invalid.spec.ts` — `missing email returns 4xx without a stack trace` (**BUG-11**).

## BUG-12: Catalog search — title and developer matching is case-sensitive
- **Severity:** High — README requires case-insensitive search; lowercase queries return no games.
- **Environment:** UI catalog search and API `GET /api/products?search=`

**Steps to reproduce**
1. `POST /api/reset`; open `http://localhost:3000`.
2. Search for `rust` (all lowercase).
3. Repeat with `Rust`, then developer `gearbox` vs `Gearbox`.

**Expected:** Partial, case-insensitive matches on title or developer (`rust` → *Rust & Rivets*; `gearbox` → the same game).  
**Actual:** `rust` → **No games found.** / `"total":0`. `Rust` → one product. `gearbox` → 0; `Gearbox` → 1.  
**Evidence:**
```bash
curl -s "http://localhost:3000/api/products?search=rust"
curl -s "http://localhost:3000/api/products?search=Rust"
```
Playwright expected failure: `tests/ui/catalog-known-bugs.spec.ts` — `search is case-insensitive` (**BUG-12**).

## BUG-13: Catalog sorting — price low→high / high→low sorts as text, not numeric
- **Severity:** High — README requires numeric price sort; cheap games are hidden on later pages.
- **Environment:** UI sort control and API `sort=price&order=asc|desc`

**Steps to reproduce**
1. `POST /api/reset`; open the catalog.
2. Choose **Price: low to high** or `GET /api/products?sort=price&order=asc&pageSize=6`.
3. Repeat with **Price: high to low**.

**Expected:** Numeric order. Low→high starts `$0.99`, `$4.99`, `$5.99` … `$100.00` last.  
**Actual:** Lexical order. Page 1 low→high: *Rust & Rivets* **$0.99**, then *Quiet Orbit* **$100.00**, then *Deep Tide* **$12.49**. *Bubble Blasters* **$4.99** is on page 2.  
**Evidence:**
```bash
curl -s "http://localhost:3000/api/products?sort=price&order=asc&pageSize=50"
```
Playwright expected failure: `tests/ui/catalog-known-bugs.spec.ts` — `price sort is numeric` (**BUG-13**).

## BUG-14: Catalog pagination — the same product appears on more than one page
- **Severity:** High — README requires each product exactly once across pages.
- **Environment:** UI paging (6 per page) and API `page` + `pageSize=6`

**Steps to reproduce**
1. `POST /api/reset`; open the catalog with default title A→Z.
2. Note page 1 last card and page 2 first card (*Mushroom Mayhem*).
3. Repeat with **Price: low to high** and *Paper Knights*.

**Expected:** Union of all pages contains each product id once.  
**Actual:** Title A→Z: id **9** (*Mushroom Mayhem*) is on page 1 and page 2. Price low→high: id **12** (*Paper Knights*) is on page 1 and page 2. Across 3 pages the API returns 15 rows and 14 unique ids.  
**Evidence:**
```bash
curl -s "http://localhost:3000/api/products?page=1&pageSize=6"
curl -s "http://localhost:3000/api/products?page=2&pageSize=6"
```
Playwright expected failure: `tests/ui/catalog-known-bugs.spec.ts` — `each product appears on only one page` (**BUG-14**).

## BUG-15: Empty coupon code returns 404 “Coupon not found”
- **Severity:** Medium — the request is rejected, but 404 / “not found” describes an unknown code rather than invalid input.
- **Environment:** API — `POST /api/cart/coupon`

**Steps to reproduce**
1. `POST /api/reset`
2. `POST /api/cart/coupon` with `X-User-Id: 1`, body `{"code":""}`

**Expected:** HTTP 400 with a validation message.  
**Actual:** HTTP 404, `{"error":"Coupon not found"}`.  
**Evidence:**
```bash
curl -s -w "\nHTTP:%{http_code}" -X POST "http://localhost:3000/api/cart/coupon" -H "X-User-Id: 1" -H "Content-Type: application/json" -d "{\"code\":\"\"}"
```

## BUG-16: Cart header counter stays wrong after removing the last line (UI)
- **Severity:** Medium — README requires the cart counter to show total units.
- **Environment:** UI — Chromium, desktop 1280×720; `http://localhost:3000`

**Steps to reproduce**
1. `POST /api/reset`; open the store; add *Bubble Blasters*.
2. Confirm the header shows **Cart (1)**.
3. Open the cart and click **Remove**.

**Expected:** Line disappears; header shows **Cart (0)**.  
**Actual:** Line disappears and totals go to empty, but the header still shows **Cart (1)**.  
**Evidence:** Playwright expected failure: `tests/ui/cart-counter.spec.ts` — `counter updates after Remove` (**BUG-16**).

## BUG-17: Cart and orders drawers are wider than a 375px viewport
- **Severity:** Medium — README requires mobile viewports ≥ 375px; the drawers clip titles and controls.
- **Environment:** UI — Chromium at **375×812**; `http://localhost:3000`

**Steps to reproduce**
1. Open the store at a **375px** wide viewport.
2. Open **Cart**, then **My orders**.

**Expected:** Cart, totals, coupon, checkout, and order rows fit the viewport.  
**Actual:** The drawer is **520px** wide and sits at `left: -145px` on a 375px viewport. **My orders** heading and row titles are clipped; only the order total remains fully visible. Checkout fields are also wider than the viewport. `body` uses `overflow-x: hidden`, so the overflow is clipped rather than scrollable.  
**Evidence:** Measured drawer box at 375×812: width 520, left −145, right 375. UI steps above.

## BUG-18: Orders panel keeps the previous user’s orders after switching user
- **Severity:** Medium — README says a user can see only their own orders in the list; the open panel does not refresh on switch.
- **Environment:** UI — Chromium, desktop 1280×720; `http://localhost:3000`

**Steps to reproduce**
1. `POST /api/reset`; as Ana Gomez place any order.
2. Open **My orders** and confirm Ana’s new order is listed.
3. Switch **Signed in as** to **Ben Carter** without closing the panel.

**Expected:** The list refreshes to Ben’s orders only (seed order **#1**, **$34.98**).  
**Actual:** The panel still shows Ana’s order until **My orders** is clicked again. After that click, Ben correctly sees only order **#1**. `GET /api/orders` as Ben is scoped correctly.  
**Evidence:** UI steps above. After switch, panel text still contains Ana’s order id; after reopening **My orders**, the list shows `Order #1` / `$34.98`.

## BUG-19: Cart subtotal in the panel can omit the second decimal (UI)
- **Severity:** Low — README asks for USD amounts with exactly two decimals.
- **Environment:** UI — Chromium, desktop 1280×720; cart drawer

**Steps to reproduce**
1. `POST /api/reset`; add *Rust & Rivets* (**$0.99**) with quantity **10**.
2. Open the cart and read **Subtotal**.

**Expected:** **$9.90**  
**Actual:** **$9.9**. **Total** on the same panel shows **$9.90**. Empty-cart subtotal shows **$0** instead of **$0.00**.  
**Evidence:** UI steps above. Playwright: `tests/ui/checkout-flow.spec.ts` accepts empty subtotal `$0` or `$0.00` because of this display bug; money format for a filled cart is asserted in `tests/ui/cart-money.spec.ts` (expected failure, **BUG-19**).
