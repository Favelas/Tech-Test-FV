import { test, expect } from '../fixtures/base.fixture';

const QUIET_ORBIT_ID = 10;
const VELVET_NOIR_ID = 14;

test.describe('API coupons @api', () => {
  test('SAVE10 discounts a single-line $100 cart by 10%', async ({ store, userId }) => {
    await store.addItem(userId, QUIET_ORBIT_ID, 1);
    const applied = await store.applyCoupon(userId, 'SAVE10');
    expect(applied.ok(), await applied.text()).toBeTruthy();

    const cart = await store.cartJson(userId);
    expect(cart.coupon).toBe('SAVE10');
    expect(cart.subtotal).toBeCloseTo(100, 2);
    expect(cart.discount).toBeCloseTo(10, 2);
    expect(cart.total).toBeCloseTo(90, 2);
  });

  test('save10 is accepted case-insensitively', async ({ store, userId }) => {
    await store.addItem(userId, QUIET_ORBIT_ID, 1);
    const applied = await store.applyCoupon(userId, 'save10');
    expect(applied.ok(), await applied.text()).toBeTruthy();

    const cart = await store.cartJson(userId);
    expect(cart.discount).toBeCloseTo(10, 2);
    expect(cart.total).toBeCloseTo(90, 2);
  });

  test('SAVE10 discounts the whole multi-line subtotal', async ({ store, userId }) => {
    test.fail(true, 'BUG-09: coupon percent applies to the first line only');

    await store.addItem(userId, QUIET_ORBIT_ID, 1);
    await store.addItem(userId, VELVET_NOIR_ID, 1);
    const applied = await store.applyCoupon(userId, 'SAVE10');
    expect(applied.ok(), await applied.text()).toBeTruthy();

    const cart = await store.cartJson(userId);
    expect(cart.subtotal).toBeCloseTo(121.5, 2);
    expect(cart.discount).toBeCloseTo(12.15, 2);
    expect(cart.total).toBeCloseTo(109.35, 2);
  });

  test('rejects expired LAUNCH50', async ({ store, userId }) => {
    test.fail(true, 'BUG-10: expired LAUNCH50 is accepted');

    await store.addItem(userId, QUIET_ORBIT_ID, 1);
    const applied = await store.applyCoupon(userId, 'LAUNCH50');
    expect(applied.status()).toBeGreaterThanOrEqual(400);
    expect(applied.status()).toBeLessThan(500);

    const cart = await store.cartJson(userId);
    expect(cart.discount).toBeCloseTo(0, 2);
    expect(cart.total).toBeCloseTo(100, 2);
  });
});
