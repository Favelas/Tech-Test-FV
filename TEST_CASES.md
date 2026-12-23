# Pixel Market — cart, coupon, and checkout

Test design for the **cart → coupon → checkout** flow per `README.md`. Run each case after `npm run reset` or `POST /api/reset`. Sign in as **Ana Gomez** unless noted. Cart quantity changes commit on **blur**. Checkout is **`POST /api/checkout`**.

**Seed data used here**

| Game | Id | Price | Stock |
| --- | ---: | ---: | ---: |
| Quiet Orbit | 10 | $100.00 | 5 |
| Velvet Noir | 14 | $21.50 | 9 |
| Pixel Farmers | 2 | $14.99 | 40 |
| Bubble Blasters | 6 | $4.99 | 100 |
| Echoes of Ash | 5 | $39.99 | 8 |
| Rust & Rivets | 11 | $0.99 | 250 |
| Paper Knights | 12 | $19.99 | **0** |

Coupons: `SAVE10` (10%), `WELCOME5` (5%), case-insensitive. `LAUNCH50` expired 2026-10-31. Money: USD, two decimals; `total = subtotal − discount`.

**Legend:** *(Happy)* · *(Boundary)* · *(Negative)*

---

## Cart

### TC-CART-001 *(Happy)* — Add item and update quantity

| | |
| --- | --- |
| **Steps** | 1. Search **Pixel Farmers** → add to cart. 2. Open cart. 3. Set quantity **3** → blur. |
| **Expected** | Cart counter **3**. Subtotal **$44.97**, discount **$0.00**, total **$44.97**. |

### TC-CART-002 *(Happy)* — Counter sums units across two lines

| | |
| --- | --- |
| **Steps** | 1. Add Pixel Farmers. 2. Add Bubble Blasters; set quantity **2**. |
| **Expected** | Counter **3**. Total **$24.97**. |

### TC-CART-003 *(Boundary)* — Quantity exactly equals stock

| | |
| --- | --- |
| **Steps** | 1. Add Quiet Orbit. 2. Set quantity **5** → blur. |
| **Expected** | Accepted. Subtotal **$500.00**. No error. |

### TC-CART-004 *(Boundary / Negative)* — Quantity above stock

| | |
| --- | --- |
| **Steps** | 1. Add Quiet Orbit. 2. Set quantity **6** → blur. |
| **Expected** | Clear error. Quantity not **6**. Stock still **5**. |

### TC-CART-005 *(Negative)* — Quantity zero in UI

| | |
| --- | --- |
| **Steps** | 1. Add Bubble Blasters → open cart. 2. Set quantity **0** → blur. |
| **Expected** | Error. No line with quantity **0**. Stock unchanged. |

### TC-CART-006 *(Negative)* — Invalid quantities via API

| | |
| --- | --- |
| **Pre** | `X-User-Id: 1`. Product **6** in cart at qty **1**. |
| **Steps** | 1. `PATCH /api/cart/items/6` `{"quantity":0}`. 2. `PATCH` with `{"quantity":-1}`. 3. `PATCH` with `{"quantity":1.5}`. 4. `GET /api/cart`. |
| **Expected** | Each invalid PATCH → **4xx**, clear message, no internal details. Cart still qty **1**. |

### TC-CART-007 *(Negative)* — Out of stock in UI (Paper Knights)

| | |
| --- | --- |
| **Steps** | 1. Search **Paper Knights**. 2. Try to add. |
| **Expected** | **Out of stock** on card. Add disabled. Counter **0**. |

### TC-CART-008 *(Negative)* — Out of stock via API (product id 12)

| | |
| --- | --- |
| **Steps** | 1. `POST /api/cart/items` `{"productId":12,"quantity":1}` with `X-User-Id: 1`. 2. `GET /api/cart`. |
| **Expected** | **4xx**. Empty cart. Stock still **0**. |

### TC-CART-009 *(Negative)* — Add with quantity 0 via API

| | |
| --- | --- |
| **Steps** | 1. `POST /api/cart/items` `{"productId":6,"quantity":0}`. |
| **Expected** | **4xx**. No zero-quantity line. |

### TC-CART-010 *(Happy)* — Remove line updates totals and counter

| | |
| --- | --- |
| **Steps** | 1. Add Pixel Farmers and Bubble Blasters. 2. Remove Pixel Farmers. |
| **Expected** | Counter **1**. Total **$4.99**. |

### TC-CART-011 *(Negative)* — Cart isolated per signed-in user

| | |
| --- | --- |
| **Steps** | 1. As Ana, add Hollow Lantern (counter **1**). 2. Switch to Ben Carter → open cart. 3. Switch back to Ana → open cart. |
| **Expected** | Ben: empty cart, counter **0**. Ana: still has Hollow Lantern. |

### TC-CART-012 *(Negative)* — Negative quantity in UI

| | |
| --- | --- |
| **Steps** | 1. Add Rust & Rivets → open cart. 2. Set quantity **−1** → blur. |
| **Expected** | Error. Counter stays **≥ 0**. Total is not negative. |

### TC-CART-013 *(Boundary)* — Money shows two decimals

| | |
| --- | --- |
| **Steps** | 1. Add Rust & Rivets. 2. Set quantity **10** → blur. |
| **Expected** | Subtotal **$9.90**, total **$9.90**. |

---

## Coupons

```gherkin
Scenario Outline: Apply percentage coupon to whole subtotal
  Given the cart subtotal is calculated from all lines
  When the shopper applies coupon "<code>"
  Then discount is <pct>% of subtotal and total equals subtotal minus discount

  Examples:
    | code      | pct |
    | SAVE10    | 10  |
    | WELCOME5  | 5   |
```

### TC-CPN-001 *(Happy)* — SAVE10 on Quiet Orbit

| | |
| --- | --- |
| **Steps** | 1. Add Quiet Orbit → open cart. 2. Apply **SAVE10**. |
| **Expected** | Subtotal **$100.00**, discount **-$10.00**, total **$90.00**. |

### TC-CPN-002 *(Happy)* — Case-insensitive code

| | |
| --- | --- |
| **Steps** | 1. Add Velvet Noir → cart. 2. Apply **save10**. |
| **Expected** | Discount **-$2.15**, total **$19.35**. |

### TC-CPN-003 *(Happy)* — WELCOME5

| | |
| --- | --- |
| **Steps** | 1. Add Quiet Orbit → apply **WELCOME5**. |
| **Expected** | Discount **-$5.00**, total **$95.00**. |

### TC-CPN-004 *(Negative)* — Expired LAUNCH50

| | |
| --- | --- |
| **Steps** | 1. Add Quiet Orbit → apply **LAUNCH50**. |
| **Expected** | Error. Discount **$0.00**. Total **$100.00**. |

### TC-CPN-005 *(Negative)* — Unknown code

| | |
| --- | --- |
| **Steps** | 1. Item in cart → apply **NOPE**. |
| **Expected** | Error. No discount. |

### TC-CPN-006 *(Negative)* — Empty coupon

| | |
| --- | --- |
| **Steps** | 1. UI: clear coupon field → apply. Optional API: `POST /api/cart/coupon` `{"code":""}`. |
| **Expected** | Error. Discount unchanged. API returns **400**. |

### TC-CPN-007 *(Happy)* — Discount on combined subtotal

| | |
| --- | --- |
| **Steps** | 1. Add Quiet Orbit + Velvet Noir. 2. Apply **SAVE10**. |
| **Expected** | Subtotal **$121.50**, discount **-$12.15**, total **$109.35**. |

### TC-CPN-008 *(Boundary)* — Rounding to two decimals

| | |
| --- | --- |
| **Steps** | 1. Add Rust & Rivets ($0.99). 2. Apply **SAVE10**. |
| **Expected** | Discount **-$0.10**, total **$0.89** (10% of $0.99 rounded to cents). |

### TC-CPN-009 *(Happy)* — Remove coupon

| | |
| --- | --- |
| **Pre** | SAVE10 applied on Quiet Orbit (total $90). |
| **Steps** | 1. `DELETE /api/cart/coupon` (`X-User-Id: 1`). 2. Reopen cart in UI. |
| **Expected** | Discount **$0.00**, total **$100.00**. |

---

## Checkout

```gherkin
Feature: Place order
  Scenario: Happy path purchase
    Given a valid cart and email "ana@example.com"
    When the shopper places the order via UI or POST /api/checkout
    Then an order is created at the cart total, the cart clears, and stock drops by quantities purchased
```

### TC-CHK-001 *(Happy)* — Undiscounted checkout (UI)

| | |
| --- | --- |
| **Steps** | 1. Add Quiet Orbit → cart. 2. Email **ana@example.com** → place order. 3. **My orders**. 4. Check Quiet Orbit stock on catalog. |
| **Expected** | Success with order id and total **$100.00**. Cart empty. Ana has the new order. Quiet Orbit stock **4** (was **5**). |

### TC-CHK-002 *(Happy)* — Checkout with SAVE10

| | |
| --- | --- |
| **Steps** | 1. Add Quiet Orbit → **SAVE10** → place order with **ana@example.com**. |
| **Expected** | Charged **$90.00**. Stock **4**. Cart cleared. |

### TC-CHK-003 *(Happy)* — Checkout via API

| | |
| --- | --- |
| **Steps** | 1. `POST /api/cart/items` `{"productId":6,"quantity":1}` (`X-User-Id: 1`). 2. `POST /api/checkout` `{"email":"ana@example.com"}`. 3. `GET /api/products/6`. |
| **Expected** | Checkout succeeds; total **$4.99**; Bubble Blasters stock **99**; cart empty. |

### TC-CHK-004 *(Happy)* — Stock reduced by line quantity

| | |
| --- | --- |
| **Steps** | 1. Add Echoes of Ash → qty **2** → checkout **ana@example.com**. 2. Check catalog stock. |
| **Expected** | Order total **$79.98**. Echoes of Ash stock **6** (was **8**). |

### TC-CHK-005 *(Negative)* — Empty email

| | |
| --- | --- |
| **Steps** | 1. Item in cart → leave email blank → place order. |
| **Expected** | Error. No order. Stock unchanged. |

### TC-CHK-006 *(Negative)* — Invalid email (no @)

| | |
| --- | --- |
| **Steps** | 1. Enter **ana.example.com** → place order. |
| **Expected** | Error. Cart and stock unchanged. |

### TC-CHK-007 *(Negative)* — API checkout without valid email

| | |
| --- | --- |
| **Steps** | 1. Item in cart. 2. `POST /api/checkout` with `{}` or `{"email":"not-an-email"}`. |
| **Expected** | **4xx** with clear message (no stack trace). No order. Stock unchanged. |

### TC-CHK-008 *(Negative)* — Empty cart

| | |
| --- | --- |
| **Steps** | 1. Empty cart → place order with valid email (UI or API). |
| **Expected** | Error. No order. |

### TC-CHK-009 *(Negative)* — Checkout quantity above stock

| | |
| --- | --- |
| **Steps** | 1. Quiet Orbit quantity **6** in cart (stock **5**). 2. Place order with **ana@example.com**. |
| **Expected** | Error. No order. Stock still **5**. |

### TC-CHK-010 *(Negative)* — Checkout with zero or negative quantity

| | |
| --- | --- |
| **Steps** | 1. Cart line quantity **0** or **−1**. 2. `POST /api/checkout` with a valid email. |
| **Expected** | **4xx**. No order. No `order_items.quantity ≤ 0`. |

### TC-CHK-011 *(Happy / Negative)* — Order list scoped to shopper

| | |
| --- | --- |
| **Pre** | Ben Carter has seed order **$34.98**; Ana has none. |
| **Steps** | 1. Ana places an order. 2. **My orders** as Ana, then switch to Ben **without** closing the panel, then click **My orders** again. |
| **Expected** | Ana sees only her order. After the switch, Ben sees only his **$34.98** order. |

---

## What runs on every pull request

After `POST /api/reset`, run one worker against the shared database.
On every PR: smoke; quantity equal to stock accepted and above stock rejected (TC-CART-003/004); API out-of-stock add blocked (TC-CART-008).
Also on every PR: `SAVE10` on a two-line cart (TC-CPN-007) and expired `LAUNCH50` rejected (TC-CPN-004).
Also on every PR: checkout with coupon, charged total, and stock reduced by quantity 2 (TC-CHK-002 / TC-CHK-004).
Also on every PR: invalid or missing email returns 4xx and no stack trace (TC-CHK-007).
Leave off the PR gate: lowercase coupon alias, $0.99 rounding (TC-CPN-008), coupon delete, and the full API quantity matrix (TC-CART-006).
Leave off the PR gate: user-switch cart isolation, extra email strings, and catalog search/sort/pagination — those run nightly or before release.
A known product bug may stay in the suite as `test.fail()` linked to `BUGS.md` so the PR still shows the open defect.
