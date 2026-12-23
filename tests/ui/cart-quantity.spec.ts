import { test, expect } from '../fixtures/base.fixture';

test.describe('Cart quantity UI @ui', () => {
  test('rejects quantity 0', async ({ catalog, cart }) => {
    test.fail(true, 'BUG-08: UI accepts quantity 0');

    await catalog.addToCart('Bubble Blasters');
    await cart.open();
    await cart.setQuantity('Bubble Blasters', 0);

    await expect(cart.line('Bubble Blasters').getByTestId('cart-qty')).not.toHaveValue('0');
    await expect(catalog.cartCount).not.toHaveText('0');
  });

  test('rejects quantity above stock', async ({ catalog, cart }) => {
    test.fail(true, 'BUG-08: UI accepts quantity above stock');

    await catalog.addToCart('Quiet Orbit');
    await cart.open();
    await cart.setQuantity('Quiet Orbit', 6);

    await expect(cart.line('Quiet Orbit').getByTestId('cart-qty')).not.toHaveValue('6');
    await expect(catalog.cartCount).not.toHaveText('6');
  });
});
