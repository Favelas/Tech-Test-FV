import { test, expect } from '../fixtures/base.fixture';

const GAME_TITLE = 'Hollow Lantern';

test.describe('Stock visibility @ui', () => {
  test('product list shows reduced stock after checkout', async ({ catalog, cart, store }) => {
    await catalog.signInAs('Ana Gomez');
    await catalog.searchFor(GAME_TITLE);

    const stockBefore = await catalog.stockOnCard(GAME_TITLE);
    expect(stockBefore).toBeGreaterThan(0);

    await catalog.card(GAME_TITLE).getByTestId('add-to-cart').click();
    await cart.open();
    await cart.placeOrder('stock.check@example.com');

    await expect(cart.checkoutMessage).toHaveClass(/ok/);

    const product = await store.product(
      Number(await catalog.card(GAME_TITLE).getAttribute('data-product-id')),
    );
    expect(product.stock).toBe(stockBefore - 1);

    await catalog.searchFor(GAME_TITLE);
    await expect(catalog.card(GAME_TITLE)).toContainText(`${stockBefore - 1} left`);
  });
});