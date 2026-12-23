import { test, expect } from '../fixtures/base.fixture';

const GAME_TITLE = 'Quiet Orbit';

test.describe('Stock visibility @ui', () => {
  test('product list shows stock reduced by quantity purchased', async ({ catalog, cart, store }) => {
    test.fail(true, 'BUG-04: checkout decrements stock by 1, not by quantity');

    await catalog.signInAs('Ana Gomez');
    await catalog.searchFor(GAME_TITLE);

    const stockBefore = await catalog.stockOnCard(GAME_TITLE);
    expect(stockBefore).toBeGreaterThan(1);

    await catalog.card(GAME_TITLE).getByTestId('add-to-cart').click();
    await expect(catalog.cartCount).toHaveText('1');
    await cart.open();
    await cart.setQuantity(GAME_TITLE, 2);
    await expect(catalog.cartCount).toHaveText('2');
    await cart.placeOrder('stock.check@example.com');

    await expect(cart.checkoutMessage).toHaveClass(/ok/);

    const productId = Number(await catalog.card(GAME_TITLE).getAttribute('data-product-id'));
    const product = await store.product(productId);
    expect(product.stock).toBe(stockBefore - 2);

    await catalog.searchFor(GAME_TITLE);
    await expect(catalog.card(GAME_TITLE)).toContainText(`${stockBefore - 2} left`);
  });
});
