import { test as base, expect } from '@playwright/test';
import { StoreClient } from '../api/store-client';
import { CartPage } from '../pages/cart.page';
import { CatalogPage } from '../pages/catalog.page';

/** Default shopper for API calls and UI sign-in. */
export const ANA_USER_ID = 1;
export const BEN_USER_ID = 2;

type AppFixtures = {
  store: StoreClient;
  catalog: CatalogPage;
  cart: CartPage;
  userId: number;
};

/**
 * Specs import `test` from here, not from `@playwright/test`, so every
 * test starts from a reset database and the same page objects.
 * `catalog` depends on `store`, so the reset finishes before the page opens.
 */
export const test = base.extend<AppFixtures>({
  userId: ANA_USER_ID,

  store: async ({ request }, use) => {
    const store = new StoreClient(request);
    const reset = await store.reset();
    if (!reset.ok()) {
      throw new Error(`POST /api/reset failed: ${reset.status()} ${await reset.text()}`);
    }
    await use(store);
  },

  catalog: async ({ page, store }, use) => {
    void store;
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await use(catalog);
  },

  cart: async ({ page, store }, use) => {
    void store;
    await use(new CartPage(page));
  },
});

export { expect };
