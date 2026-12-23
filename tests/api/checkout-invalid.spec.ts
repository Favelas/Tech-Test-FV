import { test, expect } from '../fixtures/base.fixture';

const BUBBLE_BLASTERS_ID = 6;
const QUIET_ORBIT_ID = 10;

test.describe('API checkout negatives @api', () => {
  test('rejects checkout when cart quantity is negative', async ({ store, userId }) => {
    test.fail(true, 'BUG-02: checkout accepts a negative cart total');

    await store.addItem(userId, BUBBLE_BLASTERS_ID, 1);
    await store.updateQuantity(userId, BUBBLE_BLASTERS_ID, -1);
    const checkout = await store.checkout(userId, 'ana@example.com');

    expect(checkout.status()).toBeGreaterThanOrEqual(400);
    expect(checkout.status()).toBeLessThan(500);
    const orders = await store.orders(userId);
    expect(orders).toHaveLength(0);
  });

  test('rejects checkout when cart quantity is zero', async ({ store, userId }) => {
    test.fail(true, 'BUG-03: checkout accepts quantity 0');

    await store.addItem(userId, BUBBLE_BLASTERS_ID, 0);
    const checkout = await store.checkout(userId, 'ana@example.com');

    expect(checkout.status()).toBeGreaterThanOrEqual(400);
    expect(checkout.status()).toBeLessThan(500);
  });

  test('rejects checkout when quantity exceeds stock', async ({ store, userId }) => {
    test.fail(true, 'BUG-05: checkout fulfils quantity above stock');

    await store.addItem(userId, QUIET_ORBIT_ID, 6);
    const checkout = await store.checkout(userId, 'ana@example.com');

    expect(checkout.status()).toBeGreaterThanOrEqual(400);
    expect(checkout.status()).toBeLessThan(500);

    const product = await store.product(QUIET_ORBIT_ID);
    expect(product.stock).toBe(5);
  });

  test('missing email returns 4xx without a stack trace', async ({ store, userId }) => {
    test.fail(true, 'BUG-11: missing email returns 500 with stack');

    await store.addItem(userId, BUBBLE_BLASTERS_ID, 1);
    const checkout = await store.checkoutBody(userId, {});
    expect(checkout.status()).toBeGreaterThanOrEqual(400);
    expect(checkout.status()).toBeLessThan(500);

    const body = (await checkout.json().catch(() => ({}))) as { error?: string; stack?: string };
    expect(body.error).toBeTruthy();
    expect(body.stack).toBeUndefined();
  });
});
