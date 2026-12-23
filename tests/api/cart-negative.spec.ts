import { test, expect } from '../fixtures/base.fixture';

/** Paper Knights — seed stock is 0. See BUG-04 in BUGS.md. */
const PAPER_KNIGHTS_ID = 12;
const BUBBLE_BLASTERS_ID = 6;

test.describe('API cart boundaries @api', () => {
  test('rejects out-of-stock adds and invalid quantities with 4xx', async ({ store, userId }) => {
    test.fail(true, 'BUG-04 / BUG-05 / BUG-06: invalid cart input is accepted today');

    const outOfStock = await store.addItem(userId, PAPER_KNIGHTS_ID, 1);
    expect(outOfStock.status(), 'out-of-stock add').toBeGreaterThanOrEqual(400);
    expect(outOfStock.status()).toBeLessThan(500);

    const zeroQty = await store.addItem(userId, BUBBLE_BLASTERS_ID, 0);
    expect(zeroQty.status(), 'quantity 0 on POST').toBeGreaterThanOrEqual(400);
    expect(zeroQty.status()).toBeLessThan(500);

    const negativeQty = await store.addItem(userId, BUBBLE_BLASTERS_ID, -1);
    expect(negativeQty.status(), 'negative quantity on POST').toBeGreaterThanOrEqual(400);
    expect(negativeQty.status()).toBeLessThan(500);

    for (const response of [outOfStock, zeroQty, negativeQty]) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      expect(body.error, 'error message is present').toBeTruthy();
    }
  });
});