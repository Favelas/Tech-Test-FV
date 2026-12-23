import { test, expect } from './fixtures/base.fixture';

test('store is up and the cart can be opened @smoke', async ({ catalog, cart, store }) => {
  const health = await store.health();
  expect(health.ok()).toBeTruthy();
  expect(await health.json()).toEqual({ status: 'ok' });

  await expect(catalog.heading).toHaveText('Pixel Market');
  await expect(catalog.userSelect).toBeVisible();
  await expect(catalog.cartButton).toBeVisible();

  await cart.open();
  await expect(cart.panel).toBeVisible();
  await expect(cart.couponInput).toBeVisible();
  await expect(cart.checkoutButton).toBeVisible();
});
