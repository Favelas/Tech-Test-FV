import { test, expect } from '../fixtures/base.fixture';
import { formatUsd } from '../helpers/money';

const GAME_TITLE = 'Hollow Lantern';

test.describe('Cart checkout @ui', () => {
  test('badge, cart panel totals, and confirmation after place order', async ({ catalog, cart }) => {
    await catalog.signInAs('Ana Gomez');
    await catalog.searchFor(GAME_TITLE);

    const priceText = await catalog.card(GAME_TITLE).getByTestId('product-price').textContent();
    const unitPrice = Number(priceText?.replace(/[^0-9.]+/g, '') ?? '0');

    await catalog.card(GAME_TITLE).getByTestId('add-to-cart').click();
    await expect(catalog.cartCount).toHaveText('1');

    await cart.open();
    await expect(cart.line(GAME_TITLE)).toBeVisible();
    await expect(cart.subtotal).toHaveText(formatUsd(unitPrice));
    await expect(cart.total).toHaveText(formatUsd(unitPrice));

    const email = 'ana.ui.checkout@example.com';
    await cart.placeOrder(email);

    await expect(cart.checkoutMessage).toHaveClass(/ok/);
    await expect(cart.checkoutMessage).toHaveText(/Order #\d+ placed!/);
    await expect(cart.checkoutMessage).toContainText(formatUsd(unitPrice));

    await expect(catalog.cartCount).toHaveText('0');
    await expect(cart.items).toHaveCount(0);
    await expect(cart.subtotal).toHaveText(/^\$0(\.00)?$/);
    await expect(cart.total).toHaveText(formatUsd(0));
  });
});