import { test, expect } from '../fixtures/base.fixture';

test.describe('Cart money format @ui', () => {
  test('subtotal uses two decimal places', async ({ catalog, cart }) => {
    test.fail(true, 'BUG-19: cart subtotal omits the second decimal');

    await catalog.addToCart('Rust & Rivets');
    await cart.open();
    await cart.setQuantity('Rust & Rivets', 10);
    await expect(catalog.cartCount).toHaveText('10');

    await expect(cart.subtotal).toHaveText('$9.90');
    await expect(cart.total).toHaveText('$9.90');
  });
});
