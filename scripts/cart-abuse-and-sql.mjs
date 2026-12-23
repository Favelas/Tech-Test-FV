/**
 * Resets seed, reproduces cart boundary abuse, places a Quiet Orbit order
 * (same stock rules as UI checkout), prints SQL.md result sets as JSON.
 *
 * Usage: node scripts/cart-abuse-and-sql.mjs
 * Requires: Node 22.13+, server at BASE_URL (default http://localhost:3000).
 */
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const DB_PATH = path.join(ROOT, 'data', 'store.db');

const Q1 = readFileSync(path.join(ROOT, 'SQL.md'), 'utf8')
  .split('```sql')[1]
  .split('```')[0]
  .trim();

const Q3 = readFileSync(path.join(ROOT, 'SQL.md'), 'utf8')
  .split('## 3.')[1]
  .split('```sql')[1]
  .split('```')[0]
  .trim();

async function api(method, urlPath, { userId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (userId !== undefined) headers['X-User-Id'] = String(userId);
  const res = await fetch(`${BASE}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, json };
}

function runSql(sql) {
  if (!existsSync(DB_PATH)) throw new Error(`Missing ${DB_PATH} — run npm run reset first.`);
  const db = new DatabaseSync(DB_PATH);
  try {
    return db.prepare(sql).all();
  } finally {
    db.close();
  }
}

async function main() {
  await api('POST', '/api/reset');

  await api('POST', '/api/cart/items', { userId: 1, body: { productId: 6, quantity: 0 } });
  const chkZero = await api('POST', '/api/checkout', {
    userId: 1,
    body: { email: 'abuse.zero@example.com' },
  });

  await api('POST', '/api/reset');

  await api('POST', '/api/cart/items', { userId: 1, body: { productId: 6, quantity: 1 } });
  await api('PATCH', '/api/cart/items/6', { userId: 1, body: { quantity: -1 } });
  const chkNeg = await api('POST', '/api/checkout', {
    userId: 1,
    body: { email: 'abuse.neg@example.com' },
  });

  const q1Rows = runSql(Q1);
  const q3Rows = runSql(Q3);

  await api('POST', '/api/reset');
  const before = await api('GET', '/api/products/10');
  const stockBefore = before.json.stock;
  await api('POST', '/api/cart/items', { userId: 1, body: { productId: 10, quantity: 1 } });
  const uiCheckout = await api('POST', '/api/checkout', {
    userId: 1,
    body: { email: 'sql.ui.quiet@example.com' },
  });
  const after = await api('GET', '/api/products/10');
  const orderId = uiCheckout.json?.orderId;

  const q2Sql = `
SELECT
  o.id AS order_id,
  p.id AS product_id,
  p.title,
  ${stockBefore} AS stock_before,
  oi.quantity AS purchased,
  p.stock AS stock_after,
  (${stockBefore} - oi.quantity) AS expected_stock
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id
WHERE o.id = ${orderId};
`;
  const q2Rows = runSql(q2Sql);

  console.log(
    JSON.stringify(
      {
        cartAbuse: { zeroQtyCheckout: chkZero.status, negCheckout: chkNeg.status },
        quietOrbit: { stockBefore, stockAfter: after.json.stock, orderId },
        query1_mismatched_totals: q1Rows,
        query2_stock_proof: q2Rows,
        query3_nonpositive_qty_lines: q3Rows,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});