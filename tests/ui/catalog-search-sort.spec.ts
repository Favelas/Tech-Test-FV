import { test, expect } from '../fixtures/base.fixture';

test.describe('Catalog search and sort @ui', () => {
  test('search (exact, partial, developer) and sort (title, price)', async ({ catalog, store }) => {
    await catalog.setSearch('Hollow Lantern');
    await expect(catalog.productCards).toHaveCount(1);
    await expect(catalog.card('Hollow Lantern')).toBeVisible();

    await catalog.setSearch('Lantern');
    await expect(catalog.productCards).toHaveCount(1);
    await expect(catalog.card('Hollow Lantern')).toBeVisible();

    await catalog.setSearch('Works');
    await expect(catalog.productCards).toHaveCount(1);
    await expect(catalog.card('Hollow Lantern')).toBeVisible();

    await test.step('search should be case-insensitive (README)', async () => {
      test.fail(true, 'BUG-09: search is case-sensitive');

      const api = await store.products({ search: 'rust', pageSize: 50 });
      expect(api.total).toBeGreaterThan(0);

      await catalog.setSearch('rust');
      await expect(catalog.noResults).toHaveCount(0);
      await expect(catalog.productCards.first()).toContainText(/Rust/i);
    });

    await catalog.setSearch('');

    await test.step('title A→Z', async () => {
      await catalog.selectSort('title:asc');
      const titles = await catalog.visibleTitles();
      const sorted = [...titles].sort((left, right) => left.localeCompare(right));
      expect(titles).toEqual(sorted);
    });

    await test.step('price low→high (numeric)', async () => {
      test.fail(true, 'BUG-10: price sort is lexical, not numeric');

      await catalog.selectSort('price:asc');
      const prices = await catalog.visiblePrices();
      for (let index = 1; index < prices.length; index += 1) {
        expect(prices[index]).toBeGreaterThanOrEqual(prices[index - 1]);
      }

      const fullCatalog = await store.products({ sort: 'price', order: 'asc', pageSize: 50 });
      const allPrices = fullCatalog.data.map((product) => product.price);
      const numericSorted = [...allPrices].sort((a, b) => a - b);
      expect(allPrices).toEqual(numericSorted);
    });

    await test.step('price high→low (numeric)', async () => {
      test.fail(true, 'BUG-10: price sort is lexical, not numeric');

      await catalog.selectSort('price:desc');
      const prices = await catalog.visiblePrices();
      for (let index = 1; index < prices.length; index += 1) {
        expect(prices[index]).toBeLessThanOrEqual(prices[index - 1]);
      }
    });
  });
});