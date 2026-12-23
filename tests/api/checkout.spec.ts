import { test, expect } from '../fixtures/base.fixture';

const HOLLOW_LANTERN_ID = 1;

test.describe('API checkout @api', () => {
  test('POST /api/checkout creates an order, mirrors cart lines, and deducts stock', async ({
    store,
    userId,
  }) => {
    const product = await store.product(HOLLOW_LANTERN_ID);
    const quantity = 1;
    const email = 'ana.checkout@example.com';

    await store.addItem(userId, HOLLOW_LANTERN_ID, quantity);
    const cartBefore = await store.cartJson(userId);
    expect(cartBefore.items).toHaveLength(1);
    expect(cartBefore.items[0]).toMatchObject({
      productId: HOLLOW_LANTERN_ID,
      quantity,
      unitPrice: product.price,
    });
    expect(cartBefore.total).toBeCloseTo(product.price * quantity, 2);

    const checkout = await store.checkoutJson(userId, email);
    expect(checkout.orderId).toBeGreaterThan(0);
    expect(checkout.total).toBeCloseTo(cartBefore.total, 2);
    expect(checkout.items).toEqual(cartBefore.items);

    const orders = await store.orders(userId);
    const created = orders.find((order) => order.id === checkout.orderId);
    expect(created).toMatchObject({
      email,
      total: checkout.total,
      user_id: userId,
    });

    const orderDetail = await store.orderJson(userId, checkout.orderId);
    expect(orderDetail.items).toHaveLength(1);
    expect(orderDetail.items[0]).toMatchObject({
      product_id: HOLLOW_LANTERN_ID,
      quantity,
      unit_price: product.price,
    });

    const emptyCart = await store.cartJson(userId);
    expect(emptyCart.items).toHaveLength(0);

    const productAfter = await store.product(HOLLOW_LANTERN_ID);
    expect(productAfter.stock).toBe(product.stock - quantity);
  });
});