# Pixel Market — data checks

Status: Complete (23 Dec 2026). Database: `data/store.db`. Run these after `npm run reset` unless a check says to buy first. The cart is not a table in this database. Stock lives on `products.stock`. Purchased lines live on `order_items`.

Seed baseline: 1 order, 2 order items. Questions 1 and 3 were empty on the seed. Re-run questions 1 and 3 after cart abuse. Keep the seed baseline and add the post-abuse result under it.

Float dust is not a defect. A difference of one cent is. The comparisons use `ABS(...) > 0.001` so binary `REAL` noise does not flag a row, and a $0.01 miss still does.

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

**Seed result (23 Dec 2026):** no rows. Order 1 is Ben Carter, lines $19.99 + $14.99, discount $0.00, stored total $34.98.

**After cart abuse (23 Dec 2026):** no rows. Same query after the zero-qty checkout and the negative-qty checkout in question 3. Stored `orders.total` still matched `SUM(lines) − discount` for order 2 (`total` 0) and order 3 (`total` −4.99). The defects are invalid quantities, not a mismatch between `orders.total` and line math.

## 2. Did this UI purchase reduce stock by the quantity bought?

There is no stock-history table. Capture stock before you place the order, then compare it with stock after. The confirmation message supplies the order id. Use a quantity **greater than 1**. A quantity of 1 cannot tell “minus quantity” from “minus one”.

Before you click **Place order**:

```sql
SELECT id, title, stock AS stock_before
FROM products
WHERE title IN ('Quiet Orbit');
```

**Before result (23 Dec 2026):** Quiet Orbit id 10, `stock_before` **5**.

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
WHERE o.id = 2;
```

`stock_after` must equal `stock_before - purchased`. A mismatch is a failed check.

**UI steps (23 Dec 2026):** `POST /api/reset`. Signed in as Ana Gomez. Searched **Quiet Orbit**, added 1 unit, set quantity **2**, checkout email `stock.check@example.com`. Confirmation **Order #2 placed! Total $200.00**. Catalog then showed **4 left**.

| order_id | product_id | title | stock_before | purchased | stock_after | expected_stock |
| ---: | ---: | --- | ---: | ---: | ---: | ---: |
| 2 | 10 | Quiet Orbit | 5 | 2 | **4** | **3** |

**Result: Fail.** Stock fell by 1, not by the 2 units purchased (**BUG-04**).

## 3. Order items with a quantity of 0 or less

Run this after the cart boundary attempts (quantity 0 and negative), not only on the seed. Do **not** reset between the zero-qty checkout and the negative-qty checkout, or the zero row disappears.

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

**Seed result (23 Dec 2026):** no rows.

**After trying to break the cart (23 Dec 2026):**

1. `POST /api/reset`
2. `POST /api/cart/items` with `X-User-Id: 1`, `{"productId":6,"quantity":0}` → `POST /api/checkout` `{"email":"ana@example.com"}` (order 2, total 0)
3. Run the query — one row, quantity **0**
4. Without reset: add product 6 qty 1, `PATCH /api/cart/items/6` `{"quantity":-1}` → checkout (order 3, total −4.99)
5. Run the query again **before** the next reset

| order_item_id | order_id | product_id | title | quantity | unit_price |
| ---: | ---: | ---: | --- | ---: | ---: |
| 3 | 2 | 6 | Bubble Blasters | **0** | 4.99 |
| 4 | 3 | 6 | Bubble Blasters | **−1** | 4.99 |

This confirms corrupt `order_items` can be created when checkout accepts invalid cart lines (**BUG-02**, **BUG-03**). Then run `npm run reset` to restore seed for other work.
