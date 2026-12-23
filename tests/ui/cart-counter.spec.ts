import { test, expect } from '../fixtures/base.fixture';

test.describe('Cart counter @ui', () => {
  test('counter updates after Remove', async ({ catalog, cart }) => {
    test.fail(true, 'BUG-16: cart counter stays stale after Remove');

    await catalog.signInAs('Ana Gomez');
    await catalog.addToCart('Bubble Blasters');
    await expect(catalog.cartCount).toHaveText('1');

    await cart.open();
    await cart.remove('Bubble Blasters');
    await expect(cart.items).toHaveCount(0);
    await expect(catalog.cartCount).toHaveText('0');
  });
});
