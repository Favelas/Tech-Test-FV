import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));

/** @param {string[]} lines */
const script = (lines) => ({
  listen: 'test',
  script: { type: 'text/javascript', exec: lines },
});

/** @param {string} method @param {string} path @param {object} opts */
function req(method, path, opts = {}) {
  const headers = [{ key: 'Content-Type', value: 'application/json', disabled: opts.noContentType }];
  if (opts.auth) {
    headers.push({ key: 'X-User-Id', value: '{{X-User-Id}}' });
  }
  if (opts.userIdVar) {
    headers.push({ key: 'X-User-Id', value: `{{${opts.userIdVar}}}` });
  }
  if (opts.noAuth) {
    // no X-User-Id
  }
  const body = opts.rawBody
    ? { mode: 'raw', raw: opts.rawBody }
    : opts.body
      ? { mode: 'raw', raw: typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body, null, 2) }
      : undefined;
  return {
    method,
    header: headers.filter((h) => h.disabled !== true),
    body,
    url: `{{baseUrl}}${path}`,
    description: opts.description || '',
  };
}

function folder(name, description, items) {
  return {
    name,
    description,
    item: items.map((i) => ({
      name: i.name,
      request: i.request,
      event: i.events || [],
      description: i.description || '',
    })),
  };
}

function r(name, request, events, description) {
  return { name, request, events: events || [], description: description || '' };
}

const collection = {
  info: {
    name: 'Pixel Market API',
    description:
      'Black-box API checks for the Pixel Market tech test.\n\n' +
      '**Base URL:** `{{baseUrl}}` (default `http://localhost:3000`).\n' +
      '**Session:** run **Setup → POST Reset**, then **Users & Session → GET Users** so `{{X-User-Id}}` is set (Ana Gomez).\n\n' +
      'Checkout is `POST /api/checkout` (not `/api/orders`). Paper Knights (`productId` 12) is out of stock in seed data (Spanish catalog title: Caballeros de papel).\n\n' +
      'Several negative tests assert behaviour from README requirements. If the app returns a different status, treat it as a defect candidate and log it in `BUGS.md`.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    _postman_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  },
  variable: [
    { key: 'baseUrl', value: 'http://localhost:3000' },
    { key: 'X-User-Id', value: '1' },
    { key: 'anaUserId', value: '1' },
    { key: 'benUserId', value: '2' },
    { key: 'productId_bubble', value: '6' },
    { key: 'productId_paperKnights', value: '12' },
    { key: 'productId_quietOrbit', value: '10' },
    { key: 'benSeedOrderId', value: '1' },
    { key: 'lastOrderId', value: '' },
  ],
  item: [
    folder('1. Setup', 'Health and database reset before a run.', [
      r(
        'GET Health',
        req('GET', '/api/health'),
        [
          script([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('Body status ok', () => {",
            '  const body = pm.response.json();',
            "  pm.expect(body.status).to.eql('ok');",
            '});',
          ]),
        ]
      ),
      r(
        'POST Reset',
        req('POST', '/api/reset', { noContentType: true }),
        [
          script([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
          ]),
        ],
        'Restores seed data and clears carts. Run before isolated API checks.'
      ),
    ]),
    folder(
      '2. Users & Session',
      'Loads seed users and sets `{{X-User-Id}}` for authenticated folders.',
      [
        r(
          'GET Users (set Ana Gomez as X-User-Id)',
          req('GET', '/api/users'),
          [
            script([
              "pm.test('Status 200', () => pm.response.to.have.status(200));",
              'const users = pm.response.json();',
              "pm.test('Seed users present', () => pm.expect(users.length).to.be.at.least(3));",
              "const ana = users.find((u) => u.name === 'Ana Gomez' || u.email === 'ana@example.com');",
              "const ben = users.find((u) => u.name === 'Ben Carter' || u.id === 2);",
              "pm.test('Ana Gomez found', () => pm.expect(ana).to.exist);",
              "pm.collectionVariables.set('X-User-Id', String(ana.id));",
              "pm.collectionVariables.set('anaUserId', String(ana.id));",
              'if (ben) pm.collectionVariables.set("benUserId", String(ben.id));',
              "if (pm.environment.get('baseUrl')) {",
              "  pm.environment.set('X-User-Id', String(ana.id));",
              "  pm.environment.set('anaUserId', String(ana.id));",
              '  if (ben) pm.environment.set("benUserId", String(ben.id));',
              '}',
            ]),
          ],
          'Persists Ana Gomez id into collection (and active environment) variable `X-User-Id`.'
        ),
      ]
    ),
    folder('3. Cart & Stock', 'Cart CRUD and stock boundaries. Requires `X-User-Id` header.', [
      r(
        'POST Add item — valid (Bubble Blasters)',
        req('POST', '/api/cart/items', {
          auth: true,
          rawBody: '{\n  "productId": {{productId_bubble}},\n  "quantity": 1\n}',
        }),
        [
          script([
            "pm.test('Status 201', () => pm.response.to.have.status(201));",
            'const cart = pm.response.json();',
            "pm.test('Line present', () => pm.expect(cart.items.some((i) => String(i.productId) === pm.collectionVariables.get('productId_bubble'))).to.be.true);",
          ]),
        ]
      ),
      r(
        'POST Add item — out of stock (Paper Knights / Caballeros de papel)',
        req('POST', '/api/cart/items', {
          auth: true,
          rawBody: '{\n  "productId": {{productId_paperKnights}},\n  "quantity": 1\n}',
        }),
        [
          script([
            "pm.test('Out of stock rejected (4xx per README)', function () {",
            '  pm.expect(pm.response.code, pm.response.json().error || "").to.be.within(400, 499);',
            '});',
            "pm.test('No stack trace in error body', () => {",
            '  if (pm.response.code >= 400) {',
            '    const text = pm.response.text();',
            "    pm.expect(text.toLowerCase()).to.not.include('at ');",
            "    pm.expect(text.toLowerCase()).to.not.include('sqlite');",
            '  }',
            '});',
          ]),
        ],
        'Seed product id 12, stock 0.'
      ),
      r(
        'POST Add item — quantity 0 (invalid)',
        req('POST', '/api/cart/items', {
          auth: true,
          rawBody: '{\n  "productId": {{productId_bubble}},\n  "quantity": 0\n}',
        }),
        [
          script([
            "pm.test('Invalid quantity rejected (4xx)', () => pm.expect(pm.response.code).to.be.within(400, 499));",
          ]),
        ]
      ),
      r(
        'GET Cart',
        req('GET', '/api/cart', { auth: true }),
        [
          script([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('Has items array', () => pm.expect(pm.response.json()).to.have.property('items'));",
          ]),
        ]
      ),
      r(
        'PATCH Cart item — increase quantity',
        req('PATCH', '/api/cart/items/{{productId_bubble}}', {
          auth: true,
          body: { quantity: 2 },
        }),
        [
          script([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            'const line = pm.response.json().items.find((i) => String(i.productId) === pm.collectionVariables.get("productId_bubble"));',
            "pm.test('Quantity updated', () => pm.expect(line.quantity).to.eql(2));",
          ]),
        ]
      ),
      r(
        'PATCH Cart item — quantity 0 (boundary)',
        req('PATCH', '/api/cart/items/{{productId_bubble}}', {
          auth: true,
          body: { quantity: 0 },
        }),
        [
          script([
            "pm.test('Quantity 0 rejected (4xx per README)', () => pm.expect(pm.response.code).to.be.within(400, 499));",
          ]),
        ]
      ),
      r(
        'PATCH Cart item — negative quantity',
        req('PATCH', '/api/cart/items/{{productId_bubble}}', {
          auth: true,
          body: { quantity: -1 },
        }),
        [
          script([
            "pm.test('Negative quantity rejected (4xx)', () => pm.expect(pm.response.code).to.be.within(400, 499));",
          ]),
        ]
      ),
      r(
        'PATCH Cart item — fractional quantity',
        req('PATCH', '/api/cart/items/{{productId_bubble}}', {
          auth: true,
          body: { quantity: 1.5 },
        }),
        [
          script([
            "pm.test('Fractional quantity rejected (4xx)', () => pm.expect(pm.response.code).to.be.within(400, 499));",
          ]),
        ]
      ),
      r(
        'POST Add Quiet Orbit (for stock boundary)',
        req('POST', '/api/cart/items', {
          auth: true,
          rawBody: '{\n  "productId": {{productId_quietOrbit}},\n  "quantity": 1\n}',
        }),
        [script(["pm.test('Status 201', () => pm.response.to.have.status(201));"])],
      ),
      r(
        'PATCH Cart item — above stock (Quiet Orbit)',
        req('PATCH', '/api/cart/items/{{productId_quietOrbit}}', {
          auth: true,
          body: { quantity: 6 },
        }),
        [
          script([
            "pm.test('Above stock rejected (4xx)', () => pm.expect(pm.response.code).to.be.within(400, 499));",
          ]),
        ],
        'Quiet Orbit seed stock is 5. Run after POST Add Quiet Orbit.'
      ),
      r(
        'DELETE Cart item',
        req('DELETE', '/api/cart/items/{{productId_bubble}}', { auth: true, noContentType: true }),
        [
          script([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('Item removed', () => pm.expect(pm.response.json().items.some((i) => String(i.productId) === pm.collectionVariables.get('productId_bubble'))).to.be.false);",
          ]),
        ]
      ),
    ]),
    folder('4. Coupons', 'Apply and remove cart coupons.', [
      r(
        'POST Coupon — SAVE10',
        req('POST', '/api/cart/coupon', { auth: true, body: { code: 'SAVE10' } }),
        [
          script([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('Coupon applied', () => pm.expect(pm.response.json().coupon).to.eql('SAVE10'));",
          ]),
        ]
      ),
      r(
        'POST Coupon — expired LAUNCH50',
        req('POST', '/api/cart/coupon', { auth: true, body: { code: 'LAUNCH50' } }),
        [
          script([
            "pm.test('Expired coupon rejected (4xx)', () => pm.expect(pm.response.code).to.be.within(400, 499));",
          ]),
        ]
      ),
      r(
        'POST Coupon — empty code',
        req('POST', '/api/cart/coupon', { auth: true, body: { code: '' } }),
        [
          script([
            "pm.test('Empty coupon rejected (4xx)', () => pm.expect(pm.response.code).to.be.within(400, 499));",
          ]),
        ]
      ),
      r(
        'DELETE Coupon',
        req('DELETE', '/api/cart/coupon', { auth: true, noContentType: true }),
        [
          script([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('Coupon cleared', () => pm.expect(pm.response.json().coupon).to.be.oneOf([null, '']));",
          ]),
        ]
      ),
    ]),
    folder(
      '5. Checkout & Orders',
      'Checkout creates orders via `POST /api/checkout`. List and fetch own orders.',
      [
        r(
          'POST Checkout — valid email',
          req('POST', '/api/checkout', { auth: true, body: { email: 'ana@example.com' } }),
          [
            script([
              "pm.test('Status 201', () => pm.response.to.have.status(201));",
              'const body = pm.response.json();',
              "pm.test('orderId returned', () => pm.expect(body.orderId).to.be.a('number'));",
              "pm.collectionVariables.set('lastOrderId', String(body.orderId));",
              "if (pm.environment.get('baseUrl')) pm.environment.set('lastOrderId', String(body.orderId));",
            ]),
          ],
          'Cart must contain at least one item. Run cart add requests first or reset and add.'
        ),
        r(
          'POST Checkout — empty email',
          req('POST', '/api/checkout', { auth: true, body: { email: '' } }),
          [
            script([
              "pm.test('Status 400', () => pm.response.to.have.status(400));",
              "pm.test('Clear error message', () => pm.expect(pm.response.json().error).to.be.a('string').and.not.empty);",
            ]),
          ]
        ),
        r(
          'POST Checkout — malformed email',
          req('POST', '/api/checkout', { auth: true, body: { email: 'ana.example.com' } }),
          [
            script([
              "pm.test('Status 400', () => pm.response.to.have.status(400));",
              "pm.test('Invalid email message', () => pm.expect(pm.response.json().error).to.match(/email/i));",
            ]),
          ]
        ),
        r(
          'GET Orders — list own',
          req('GET', '/api/orders', { auth: true }),
          [
            script([
              "pm.test('Status 200', () => pm.response.to.have.status(200));",
              "pm.test('Response is array', () => pm.expect(pm.response.json()).to.be.an('array');",
            ]),
          ]
        ),
        r(
          'GET Order by id — own (last checkout)',
          req('GET', '/api/orders/{{lastOrderId}}', { auth: true }),
          [
            script([
              "pm.test('Status 200', () => pm.response.to.have.status(200));",
              "pm.test('Order id matches', () => pm.expect(String(pm.response.json().id)).to.eql(pm.collectionVariables.get('lastOrderId')));",
            ]),
          ],
          'Set `lastOrderId` via successful checkout or collection variable manually.'
        ),
      ]
    ),
    folder('6. Security & Negative Paths', 'Missing auth, IDOR, and unknown resources.', [
      r(
        'GET Cart — without X-User-Id',
        req('GET', '/api/cart', { noContentType: true }),
        [
          script([
            "pm.test('Status 401 (or 403)', () => pm.expect(pm.response.code).to.be.oneOf([401, 403]));",
            "pm.test('Error message present', () => pm.expect(pm.response.json().error).to.be.a('string');",
          ]),
        ]
      ),
      r(
        'GET Orders — without X-User-Id',
        req('GET', '/api/orders', { noContentType: true }),
        [
          script([
            "pm.test('Status 401 (or 403)', () => pm.expect(pm.response.code).to.be.oneOf([401, 403]));",
          ]),
        ]
      ),
      r(
        'GET Order by id — IDOR (Ana requests Ben seed order 1)',
        req('GET', '/api/orders/{{benSeedOrderId}}', { userIdVar: 'anaUserId', noContentType: true }),
        [
          script([
            "pm.test('IDOR blocked — 403 or 404 (README: only own orders by id)', function () {",
            "  pm.expect(pm.response.code, 'If 200, file BUG: cross-user order read').to.be.oneOf([403, 404]);",
            '});',
          ]),
        ],
        'Ben Carter owns seed order id 1. Ana (`anaUserId`) must not read it.'
      ),
      r(
        'GET Product — unknown id 999999',
        req('GET', '/api/products/999999', { noContentType: true }),
        [
          script([
            "pm.test('Status 404', () => pm.response.to.have.status(404));",
            "pm.test('Product not found', () => pm.expect(pm.response.json().error).to.match(/not found/i));",
          ]),
        ]
      ),
    ]),
  ],
};

const environment = {
  id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  name: 'Pixel Market Local',
  values: [
    { key: 'baseUrl', value: 'http://localhost:3000', enabled: true },
    { key: 'X-User-Id', value: '1', enabled: true },
    { key: 'anaUserId', value: '1', enabled: true },
    { key: 'benUserId', value: '2', enabled: true },
    { key: 'productId_bubble', value: '6', enabled: true },
    { key: 'productId_paperKnights', value: '12', enabled: true },
    { key: 'productId_quietOrbit', value: '10', enabled: true },
    { key: 'benSeedOrderId', value: '1', enabled: true },
    { key: 'lastOrderId', value: '', enabled: true },
  ],
  _postman_variable_scope: 'environment',
  _postman_exported_at: new Date().toISOString(),
  _postman_exported_using: 'Pixel Market QA scaffold',
};

mkdirSync(__dir, { recursive: true });
writeFileSync(join(__dir, 'Pixel-Market-API.postman_collection.json'), JSON.stringify(collection, null, 2));
writeFileSync(join(__dir, 'Pixel-Market-Local.postman_environment.json'), JSON.stringify(environment, null, 2));
console.log('Wrote collection and environment to postman/');