/**
 * Mirrors Pixel-Market-API.postman_collection.json expectations (README = source of truth).
 */
const BASE = process.env.BASE_URL || 'http://localhost:3000';

/** @typedef {{ folder: string, name: string, method: string, path: string, headers?: Record<string,string>, body?: unknown, expect: (res: {status:number, body: unknown, text: string}) => { pass: boolean, note?: string } }} Case */

const violations = [];
const passes = [];

async function call(method, path, { headers = {}, body } = {}) {
  const h = { ...headers };
  let payload;
  if (body !== undefined) {
    h['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(BASE + path, { method, headers: h, body: payload });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  return { status: res.status, body: parsed, text };
}

function curl(method, path, headers, body) {
  const parts = [`curl -s -w "\\n%{http_code}" -X ${method} "${BASE}${path}"`];
  for (const [k, v] of Object.entries(headers || {})) {
    parts.push(`-H "${k}: ${v}"`);
  }
  if (body !== undefined) {
    parts.push(`-d '${JSON.stringify(body)}'`);
  }
  return parts.join(' ');
}

function record(caseInfo, res, expectedDesc, pass, note) {
  const row = {
    folder: caseInfo.folder,
    test: caseInfo.name,
    endpoint: `${caseInfo.method} ${caseInfo.path}`,
    expected: expectedDesc,
    actual: `HTTP ${res.status}${note ? ` — ${note}` : ''}`,
    body: typeof res.body === 'object' ? res.body : res.text,
    curl: curl(caseInfo.method, caseInfo.path, caseInfo.headers, caseInfo.body),
  };
  if (pass) passes.push(row);
  else violations.push(row);
}

async function reset() {
  return call('POST', '/api/reset');
}

async function runCase(c) {
  const res = await call(c.method, c.path, { headers: c.headers, body: c.body });
  const { pass, note } = c.expect(res);
  record(c, res, c.expectedDesc, pass, note);
  return res;
}

async function main() {
  await fetch(BASE + '/api/health').catch(() => {
    console.error(`Cannot reach ${BASE}. Run: npm start`);
    process.exit(1);
  });

  let anaId = 1;
  let benId = 2;
  let lastOrderId = null;

  // --- Folder 1 Setup ---
  await runCase({
    folder: '1. Setup',
    name: 'GET Health',
    method: 'GET',
    path: '/api/health',
    expectedDesc: 'HTTP 200, status ok',
    expect: (r) => ({
      pass: r.status === 200 && r.body?.status === 'ok',
      note: JSON.stringify(r.body),
    }),
  });

  await reset();
  await runCase({
    folder: '1. Setup',
    name: 'POST Reset',
    method: 'POST',
    path: '/api/reset',
    expectedDesc: 'HTTP 200',
    expect: (r) => ({ pass: r.status === 200 }),
  });

  // --- Folder 2 Users ---
  const usersRes = await call('GET', '/api/users');
  const users = usersRes.body;
  anaId = users.find((u) => u.email === 'ana@example.com')?.id ?? 1;
  benId = users.find((u) => u.id === 2)?.id ?? 2;

  await runCase({
    folder: '2. Users & Session',
    name: 'GET Users',
    method: 'GET',
    path: '/api/users',
    expectedDesc: 'HTTP 200, Ana Gomez present',
    expect: (r) => ({
      pass: r.status === 200 && Array.isArray(r.body) && r.body.some((u) => u.name === 'Ana Gomez'),
    }),
  });

  const H = (id) => ({ 'X-User-Id': String(id) });

  // --- Folder 3 Cart ---
  await reset();

  await runCase({
    folder: '3. Cart & Stock',
    name: 'POST Add valid item',
    method: 'POST',
    path: '/api/cart/items',
    headers: H(anaId),
    body: { productId: 6, quantity: 1 },
    expectedDesc: 'HTTP 201',
    expect: (r) => ({ pass: r.status === 201 }),
  });

  await runCase({
    folder: '3. Cart & Stock',
    name: 'POST Add out-of-stock Paper Knights (12)',
    method: 'POST',
    path: '/api/cart/items',
    headers: H(anaId),
    body: { productId: 12, quantity: 1 },
    expectedDesc: 'HTTP 4xx (out of stock cannot be added via API)',
    expect: (r) => ({
      pass: r.status >= 400 && r.status < 500,
      note: r.status < 400 ? `cart accepted OOS item: ${JSON.stringify(r.body)}` : undefined,
    }),
  });

  await runCase({
    folder: '3. Cart & Stock',
    name: 'POST Add quantity 0',
    method: 'POST',
    path: '/api/cart/items',
    headers: H(anaId),
    body: { productId: 6, quantity: 0 },
    expectedDesc: 'HTTP 4xx',
    expect: (r) => ({ pass: r.status >= 400 && r.status < 500 }),
  });

  await runCase({
    folder: '3. Cart & Stock',
    name: 'GET Cart',
    method: 'GET',
    path: '/api/cart',
    headers: H(anaId),
    expectedDesc: 'HTTP 200',
    expect: (r) => ({ pass: r.status === 200 }),
  });

  await runCase({
    folder: '3. Cart & Stock',
    name: 'PATCH increase qty',
    method: 'PATCH',
    path: '/api/cart/items/6',
    headers: H(anaId),
    body: { quantity: 2 },
    expectedDesc: 'HTTP 200, quantity 2',
    expect: (r) => ({
      pass: r.status === 200 && r.body?.items?.find((i) => i.productId === 6)?.quantity === 2,
    }),
  });

  await runCase({
    folder: '3. Cart & Stock',
    name: 'PATCH quantity 0',
    method: 'PATCH',
    path: '/api/cart/items/6',
    headers: H(anaId),
    body: { quantity: 0 },
    expectedDesc: 'HTTP 4xx (quantity must be >= 1)',
    expect: (r) => ({
      pass: r.status >= 400 && r.status < 500,
      note: r.status === 200 ? `stored qty=${r.body?.items?.find((i) => i.productId === 6)?.quantity}` : undefined,
    }),
  });

  await runCase({
    folder: '3. Cart & Stock',
    name: 'PATCH negative quantity',
    method: 'PATCH',
    path: '/api/cart/items/6',
    headers: H(anaId),
    body: { quantity: -1 },
    expectedDesc: 'HTTP 4xx',
    expect: (r) => ({
      pass: r.status >= 400 && r.status < 500,
      note: r.status === 200 ? `stored qty=${r.body?.items?.find((i) => i.productId === 6)?.quantity}` : undefined,
    }),
  });

  await runCase({
    folder: '3. Cart & Stock',
    name: 'PATCH fractional quantity',
    method: 'PATCH',
    path: '/api/cart/items/6',
    headers: H(anaId),
    body: { quantity: 1.5 },
    expectedDesc: 'HTTP 4xx (whole number quantity)',
    expect: (r) => ({
      pass: r.status >= 400 && r.status < 500,
      note: r.status === 200 ? `stored qty=${r.body?.items?.find((i) => i.productId === 6)?.quantity}` : undefined,
    }),
  });

  await reset();
  await call('POST', '/api/cart/items', { headers: { ...H(anaId), 'Content-Type': 'application/json' }, body: JSON.stringify({ productId: 10, quantity: 1 }) });

  await runCase({
    folder: '3. Cart & Stock',
    name: 'PATCH above stock (Quiet Orbit stock 5)',
    method: 'PATCH',
    path: '/api/cart/items/10',
    headers: H(anaId),
    body: { quantity: 6 },
    expectedDesc: 'HTTP 4xx (cannot exceed stock)',
    expect: (r) => ({
      pass: r.status >= 400 && r.status < 500,
      note: r.status === 200 ? `stored qty=${r.body?.items?.find((i) => i.productId === 10)?.quantity}` : undefined,
    }),
  });

  // --- Folder 4 Coupons ---
  await reset();
  await call('POST', '/api/cart/items', { headers: { ...H(anaId), 'Content-Type': 'application/json' }, body: JSON.stringify({ productId: 10, quantity: 1 }) });

  await runCase({
    folder: '4. Coupons',
    name: 'POST SAVE10',
    method: 'POST',
    path: '/api/cart/coupon',
    headers: H(anaId),
    body: { code: 'SAVE10' },
    expectedDesc: 'HTTP 200, coupon SAVE10, discount $10 on $100',
    expect: (r) => {
      const ok = r.status === 200 && r.body?.coupon === 'SAVE10' && r.body?.discount === 10 && r.body?.total === 90;
      return { pass: ok, note: ok ? undefined : JSON.stringify({ coupon: r.body?.coupon, discount: r.body?.discount, total: r.body?.total }) };
    },
  });

  await runCase({
    folder: '4. Coupons',
    name: 'POST expired LAUNCH50',
    method: 'POST',
    path: '/api/cart/coupon',
    headers: H(anaId),
    body: { code: 'LAUNCH50' },
    expectedDesc: 'HTTP 4xx (expired 2026-10-31)',
    expect: (r) => ({
      pass: r.status >= 400 && r.status < 500,
      note: r.status === 200 ? `coupon applied: ${r.body?.coupon}` : undefined,
    }),
  });

  await runCase({
    folder: '4. Coupons',
    name: 'POST empty coupon',
    method: 'POST',
    path: '/api/cart/coupon',
    headers: H(anaId),
    body: { code: '' },
    expectedDesc: 'HTTP 4xx',
    expect: (r) => ({ pass: r.status >= 400 && r.status < 500, note: r.status === 404 ? 'got 404 Coupon not found' : undefined }),
  });

  await runCase({
    folder: '4. Coupons',
    name: 'DELETE coupon',
    method: 'DELETE',
    path: '/api/cart/coupon',
    headers: H(anaId),
    expectedDesc: 'HTTP 200, coupon cleared',
    expect: (r) => ({ pass: r.status === 200 && (r.body?.coupon == null || r.body?.coupon === '') }),
  });

  // --- Folder 5 Checkout ---
  await reset();
  await call('POST', '/api/cart/items', { headers: { ...H(anaId), 'Content-Type': 'application/json' }, body: JSON.stringify({ productId: 6, quantity: 1 }) });

  const co = await call('POST', '/api/checkout', { headers: { ...H(anaId), 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'ana@example.com' }) });
  lastOrderId = co.body?.orderId;

  await runCase({
    folder: '5. Checkout & Orders',
    name: 'POST Checkout valid',
    method: 'POST',
    path: '/api/checkout',
    headers: H(anaId),
    body: { productId: 'already-run', email: 'ana@example.com' },
    expectedDesc: 'HTTP 201, orderId, total $4.99',
    expect: () => ({
      pass: co.status === 201 && co.body?.total === 4.99,
      note: `orderId=${lastOrderId}, total=${co.body?.total}`,
    }),
  });

  // Order total integrity (SQL-style)
  const orderDetail = await call('GET', `/api/orders/${lastOrderId}`, { headers: H(anaId) });
  const linesSum = orderDetail.body?.items?.reduce((s, i) => s + i.quantity * i.unit_price, 0) ?? 0;
  const computed = Math.round((linesSum - (orderDetail.body?.discount ?? 0)) * 100) / 100;
  await runCase({
    folder: '5. Checkout & Orders',
    name: 'Order total integrity (lines − discount)',
    method: 'GET',
    path: `/api/orders/${lastOrderId}`,
    headers: H(anaId),
    expectedDesc: `stored total equals SUM(qty×unit_price)−discount (${computed})`,
    expect: () => ({
      pass: Math.abs((orderDetail.body?.total ?? 0) - computed) < 0.001,
      note: `stored=${orderDetail.body?.total}, computed=${computed}`,
    }),
  });

  await reset();
  await call('POST', '/api/cart/items', { headers: { ...H(anaId), 'Content-Type': 'application/json' }, body: JSON.stringify({ productId: 6, quantity: 1 }) });

  await runCase({
    folder: '5. Checkout & Orders',
    name: 'POST Checkout empty email',
    method: 'POST',
    path: '/api/checkout',
    headers: H(anaId),
    body: { email: '' },
    expectedDesc: 'HTTP 400',
    expect: (r) => ({ pass: r.status === 400 }),
  });

  await runCase({
    folder: '5. Checkout & Orders',
    name: 'POST Checkout malformed email',
    method: 'POST',
    path: '/api/checkout',
    headers: H(anaId),
    body: { email: 'ana.example.com' },
    expectedDesc: 'HTTP 400',
    expect: (r) => ({ pass: r.status === 400 }),
  });

  await reset();
  await runCase({
    folder: '5. Checkout & Orders',
    name: 'POST Checkout empty cart',
    method: 'POST',
    path: '/api/checkout',
    headers: H(anaId),
    body: { email: 'ana@example.com' },
    expectedDesc: 'HTTP 400 Cart is empty',
    expect: (r) => ({ pass: r.status === 400 }),
  });

  await reset();
  await call('POST', '/api/cart/items', { headers: { ...H(anaId), 'Content-Type': 'application/json' }, body: JSON.stringify({ productId: 6, quantity: 1 }) });
  await call('POST', '/api/checkout', { headers: { ...H(anaId), 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'ana@example.com' }) });

  const anaOrders = await call('GET', '/api/orders', { headers: H(anaId) });
  await runCase({
    folder: '5. Checkout & Orders',
    name: 'GET Orders list own',
    method: 'GET',
    path: '/api/orders',
    headers: H(anaId),
    expectedDesc: 'HTTP 200, only Ana orders',
    expect: () => ({
      pass: anaOrders.status === 200 && anaOrders.body.every((o) => o.user_id === anaId),
      note: anaOrders.body?.map((o) => `id=${o.id} user=${o.user_id}`).join(', '),
    }),
  });

  // Ben seed order in list isolation for Ana
  await reset();
  const anaList = await call('GET', '/api/orders', { headers: H(anaId) });
  const benList = await call('GET', '/api/orders', { headers: H(benId) });
  await runCase({
    folder: '5. Checkout & Orders',
    name: 'GET Orders list — Ana has no Ben seed order',
    method: 'GET',
    path: '/api/orders',
    headers: H(anaId),
    expectedDesc: 'Ana list empty or only Ana orders (no Ben order 1)',
    expect: () => ({
      pass: !anaList.body?.some((o) => o.id === 1 && o.user_id === benId),
      note: `Ana orders: ${JSON.stringify(anaList.body)}`,
    }),
  });

  // --- Folder 6 Security ---
  await runCase({
    folder: '6. Security & Negative Paths',
    name: 'GET Cart without X-User-Id',
    method: 'GET',
    path: '/api/cart',
    expectedDesc: 'HTTP 401 or 403',
    expect: (r) => ({ pass: r.status === 401 || r.status === 403, note: JSON.stringify(r.body) }),
  });

  await runCase({
    folder: '6. Security & Negative Paths',
    name: 'GET Orders without X-User-Id',
    method: 'GET',
    path: '/api/orders',
    expectedDesc: 'HTTP 401 or 403',
    expect: (r) => ({ pass: r.status === 401 || r.status === 403 }),
  });

  const idor = await call('GET', '/api/orders/1', { headers: H(anaId) });
  await runCase({
    folder: '6. Security & Negative Paths',
    name: 'GET Order 1 as Ana (IDOR — Ben order)',
    method: 'GET',
    path: '/api/orders/1',
    headers: H(anaId),
    expectedDesc: 'HTTP 403 or 404 (only own orders by id)',
    expect: () => ({
      pass: idor.status === 403 || idor.status === 404,
      note: idor.status === 200 ? `exposed ben order: user_id=${idor.body?.user_id}, email=${idor.body?.email}` : undefined,
    }),
  });

  await runCase({
    folder: '6. Security & Negative Paths',
    name: 'GET Product 999999',
    method: 'GET',
    path: '/api/products/999999',
    expectedDesc: 'HTTP 404',
    expect: (r) => ({ pass: r.status === 404 }),
  });

  // Checkout with negative total cart (from bad qty) — integrity probe
  await reset();
  await call('POST', '/api/cart/items', { headers: { ...H(anaId), 'Content-Type': 'application/json' }, body: JSON.stringify({ productId: 6, quantity: 1 }) });
  await call('PATCH', '/api/cart/items/6', { headers: { ...H(anaId), 'Content-Type': 'application/json' }, body: JSON.stringify({ quantity: -1 }) });
  const negCheckout = await call('POST', '/api/checkout', { headers: { ...H(anaId), 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'ana@example.com' }) });
  await runCase({
    folder: '5. Checkout & Orders',
    name: 'POST Checkout with negative cart total',
    method: 'POST',
    path: '/api/checkout',
    headers: H(anaId),
    body: { email: 'ana@example.com' },
    expectedDesc: 'HTTP 4xx — must not create order with negative total',
    expect: () => ({
      pass: negCheckout.status >= 400 && negCheckout.status < 500,
      note: negCheckout.status === 201 ? `orderId=${negCheckout.body?.orderId}, total=${negCheckout.body?.total}` : JSON.stringify(negCheckout.body),
    }),
  });

  // POST starlight courier OOS id 7
  await reset();
  await runCase({
    folder: '3. Cart & Stock',
    name: 'POST Starlight Courier (id 7, stock 0)',
    method: 'POST',
    path: '/api/cart/items',
    headers: H(anaId),
    body: { productId: 7, quantity: 1 },
    expectedDesc: 'HTTP 4xx',
    expect: (r) => ({ pass: r.status >= 400 && r.status < 500, note: r.status === 201 ? JSON.stringify(r.body) : undefined }),
  });

  const report = {
    runAt: new Date().toISOString(),
    baseUrl: BASE,
    summary: { passed: passes.length, failed: violations.length },
    violations,
    passes,
  };

  const outPath = new URL('./api-audit-report.json', import.meta.url);
  const fs = await import('node:fs');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ summary: report.summary, violations: violations.length }));
  for (const v of violations) {
    console.log('\nFAIL', v.folder, v.test);
    console.log(' ', v.endpoint);
    console.log('  Expected:', v.expected);
    console.log('  Actual:', v.actual);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});