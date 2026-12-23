/** After `playwright test tests/ui/stock-after-purchase.spec.ts`, prints Q2 row for Hollow Lantern. */
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'store.db');
const db = new DatabaseSync(DB);

const latest = db
  .prepare(
    `SELECT o.id AS order_id, o.email
     FROM orders o
     WHERE o.user_id = 1
     ORDER BY o.id DESC
     LIMIT 1`,
  )
  .get();

const row = db
  .prepare(
    `
SELECT
  o.id AS order_id,
  p.id AS product_id,
  p.title,
  oi.quantity AS purchased,
  p.stock AS stock_after,
  (p.stock + oi.quantity) AS stock_before
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id
WHERE o.id = @orderId AND p.title = 'Hollow Lantern';
`,
  )
  .get({ orderId: latest.order_id });

db.close();
console.log(JSON.stringify({ latestOrder: latest, q2: row }, null, 2));