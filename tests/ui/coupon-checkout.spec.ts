import { test, expect } from '../fixtures/base.fixture';

test.describe('Coupon checkout @ui', () => {
  test('SAVE10 on Quiet Orbit charges $90.00', async ({ catalog, cart }) => {
    await catalog.addToCart('Quiet Orbit');
    await cart.open();
    await cart.applyCoupon('SAVE10');

    await expect(cart.discount).toHaveText('-$10.00');
    await expect(cart.total).toHaveText('$90.00');

    await cart.placeOrder('ana.coupon@example.com');
    await expect(cart.checkoutMessage).toHaveClass(/ok/);
    await expect(cart.checkoutMessage).toContainText('$90.00');
  });

  test('rejects expired LAUNCH50 in the cart', async ({ catalog, cart }) => {
    test.fail(true, 'BUG-10: expired LAUNCH50 is accepted');

    await catalog.addToCart('Quiet Orbit');
    await cart.open();
    await cart.applyCoupon('LAUNCH50');

    await expect(cart.couponMessage).toHaveClass(/error/);
    await expect(cart.discount).toHaveText('-$0.00');
    await expect(cart.total).toHaveText('$100.00');
  });
});
