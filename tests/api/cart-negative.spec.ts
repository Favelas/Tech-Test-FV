import { test, expect } from '../fixtures/base.fixture';

/** Paper Knights — seed stock is 0. See BUG-06. */
const PAPER_KNIGHTS_ID = 12;
const BUBBLE_BLASTERS_ID = 6;
const QUIET_ORBIT_ID = 10;

async function expectClientError(response: { status: () => number; json: () => Promise<unknown> }, label: string) {
  expect(response.status(), label).toBeGreaterThanOrEqual(400);
  expect(response.status(), label).toBeLessThan(500);
  const body = (await response.json().catch(() => ({}))) as { error?: string; stack?: string };
  expect(body.error, `${label}: error message`).toBeTruthy();
  expect(body.stack, `${label}: no stack`).toBeUndefined();
}

test.describe('API cart boundaries @api', () => {
  test('rejects out-of-stock add with 4xx', async ({ store, userId }) => {
    test.fail(true, 'BUG-06: API accepts out-of-stock adds');

    const outOfStock = await store.addItem(userId, PAPER_KNIGHTS_ID, 1);
    await expectClientError(outOfStock, 'out-of-stock add');

    const cart = await store.cartJson(userId);
    expect(cart.items).toHaveLength(0);
  });

  test('rejects POST quantity 0 with 4xx', async ({ store, userId }) => {
    test.fail(true, 'BUG-07: POST /api/cart/items accepts quantity 0');

    const zeroQty = await store.addItem(userId, BUBBLE_BLASTERS_ID, 0);
    await expectClientError(zeroQty, 'quantity 0 on POST');
  });

  test('rejects POST quantity -1 with 4xx', async ({ store, userId }) => {
    test.fail(true, 'BUG-07: POST /api/cart/items accepts negative quantity');

    const negativeQty = await store.addItem(userId, BUBBLE_BLASTERS_ID, -1);
    await expectClientError(negativeQty, 'negative quantity on POST');
  });

  test('rejects PATCH quantity 0, -1, and 1.5 with 4xx', async ({ store, userId }) => {
    test.fail(true, 'BUG-07: PATCH accepts invalid quantities');

    const added = await store.addItem(userId, BUBBLE_BLASTERS_ID, 1);
    expect(added.ok()).toBeTruthy();

    for (const quantity of [0, -1, 1.5]) {
      const patched = await store.updateQuantity(userId, BUBBLE_BLASTERS_ID, quantity);
      await expectClientError(patched, `PATCH quantity ${quantity}`);
    }

    const cart = await store.cartJson(userId);
    expect(cart.items[0]?.quantity).toBe(1);
  });

  test('rejects POST quantity above stock with 4xx', async ({ store, userId }) => {
    test.fail(true, 'BUG-07: POST accepts quantity above stock');

    const aboveStock = await store.addItem(userId, QUIET_ORBIT_ID, 6);
    await expectClientError(aboveStock, 'quantity above stock');
  });
});
