# Pixel Market — data checks

Status: Complete (23 Dec 2026). Database: `data/store.db`. Run these after `npm run reset` unless a check says to buy first. The cart is not a table in this database. Stock lives on `products.stock`. Purchased lines live on `order_items`.

Seed baseline checked on 22 Dec 2026, before any exploratory purchase in this session: 1 order, 2 order items, and the two result sets below were empty. Re-run questions 1 and 3 after you have tried to break the cart. Paste the new result under each query. Do not replace the seed baseline; add a dated line under it.

Float dust is not a defect. A difference of one cent is. The comparisons use `ABS(... ) > 0.001` so binary `REAL` noise does not flag a row, and a $0.01 miss still does.

## 1. Orders whose total is not the sum of the lines minus the discount

Question: which orders have `orders.total` not equal to `SUM(quantity * unit_price) - discount`?

```sql
SELECT
  o.id AS order_id,
  o.user_id,
  o.subtotal AS stored_subtotal,
  o.discount,
  o.total AS stored_total,
  ROUND(COALESCE(SUM(oi.quantity * oi.unit_price), 0), 2) AS lines_subtotal,
  ROUND(COALESCE(SUM(oi.quantity * oi.unit_price), 0) - o.discount, 2) AS computed_total
FROM orders o
LEFT JOIN order_items oi ON oi.order_id = o.id
GROUP BY o.id
HAVING ABS(
  o.total - (COALESCE(SUM(oi.quantity * oi.unit_price), 0) - o.discount)
) > 0.001
ORDER BY o.id;
```

**Seed result (22 Dec 2026):** no rows. Order 1 is Ben Carter, lines $19.99 + $14.99, discount $0.00, stored total $34.98.

**After exploratory testing (23 Dec 2026):** no rows — same query after cart abuse flows (zero-qty checkout, negative-qty checkout per **BUG-02** / **BUG-03**). Stored `orders.total` still matched `SUM(lines) − discount` for every order in the database at that point; the defects are bad business data (negative or zero quantities), not a mismatch between `orders.total` and line math.

## 2. Did this UI purchase reduce stock by the quantity bought?

There is no stock-history table. Capture stock before you place the order, then compare it with stock after. The confirmation message supplies the order id.

Before you click **Place order** (one row per title you are about to buy):

```sql
SELECT id, title, stock AS stock_before
FROM products
WHERE title IN ('Quiet Orbit');
```

After the order, replace the two literals. `stock_before` is the number you just wrote down. `order_id` is the id from the confirmation.

```sql
SELECT
  o.id AS order_id,
  p.id AS product_id,
  p.title,
  5 AS stock_before,
  oi.quantity AS purchased,
  p.stock AS stock_after,
  (5 - oi.quantity) AS expected_stock
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id
WHERE o.id = 0;
```

Change `5` and `0` to the captured stock and the new order id. For more than one line, run the before-query for each title and check each row: `stock_after` must equal `stock_before - purchased`.

A mismatch, a missing `order_items` row, or a second product whose stock moved when it was not in the order is a failed check. Record the before values, the after rows, and pass or fail.

**Result (23 Dec 2026, UI):** `npx playwright test tests/ui/stock-after-purchase.spec.ts` after `npm run reset`. Signed in as Ana Gomez, searched **Hollow Lantern**, added 1 unit, checkout email `stock.check@example.com`. Confirmation **Order #2**.

| Order id | Product | Stock before | Purchased | Stock after | Result |
| --- | --- | --- | --- | --- | --- |
| 2 | Hollow Lantern | 25 | 1 | 24 | **Pass** — `stock_after` = `stock_before − purchased` |

Post-checkout row from `data/store.db` (same shape as the query above):

| order_id | product_id | title | stock_before | purchased | stock_after | expected_stock |
| ---: | ---: | --- | ---: | ---: | ---: | ---: |
| 2 | 1 | Hollow Lantern | 25 | 1 | 24 | 24 |

## 3. Order items with a quantity of 0 or less

Run this after the cart boundary attempts (quantity 0, negative, and above stock), not only on the seed.

```sql
SELECT
  oi.id AS order_item_id,
  oi.order_id,
  oi.product_id,
  p.title,
  oi.quantity,
  oi.unit_price
FROM order_items oi
JOIN products p ON p.id = oi.product_id
WHERE oi.quantity <= 0
ORDER BY oi.order_id, oi.id;
```

**Seed result (22 Dec 2026):** no rows.

**After trying to break the cart (23 Dec 2026):** one row — reproduced manually via API (same steps as **BUG-03** / **BUG-02**):

1. `POST /api/reset`
2. `POST /api/cart/items` with `X-User-Id: 1`, `{"productId":6,"quantity":0}` → `POST /api/checkout` `{"email":"ana@example.com"}` (creates zero-qty line)
3. `POST /api/reset` again, add product 6 qty 1, `PATCH /api/cart/items/6` `{"quantity":-1}` → checkout (creates negative qty line)
4. Run the query above **before** the next reset

Then run `npm run reset` to restore seed for other work.

| order_item_id | order_id | product_id | title | quantity | unit_price |
| ---: | ---: | ---: | --- | ---: | ---: |
| 3 | 2 | 6 | Bubble Blasters | **−1** | 4.99 |

This confirms corrupt `order_items` can be created when checkout accepts invalid cart lines (**BUG-02**, **BUG-05**).
