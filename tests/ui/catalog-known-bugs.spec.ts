import { test, expect } from '../fixtures/base.fixture';

test.describe('Catalog known bugs @ui', () => {
  test('search is case-insensitive', async ({ catalog, store }) => {
    test.fail(true, 'BUG-12: search is case-sensitive');

    const api = await store.products({ search: 'rust', pageSize: 50 });
    expect(api.total).toBeGreaterThan(0);

    await catalog.setSearch('rust');
    await expect(catalog.noResults).toHaveCount(0);
    await expect(catalog.productCards.first()).toContainText(/Rust/i);
  });

  test('price sort is numeric', async ({ catalog, store }) => {
    test.fail(true, 'BUG-13: price sort is lexical, not numeric');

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

  test('each product appears on only one page', async ({ catalog }) => {
    test.fail(true, 'BUG-14: pagination repeats a product across pages');

    await catalog.selectSort('title:asc');
    const page1 = await catalog.visibleTitles();
    await catalog.nextPage();
    const page2 = await catalog.visibleTitles();

    const overlap = page1.filter((title) => page2.includes(title));
    expect(overlap, `repeated titles: ${overlap.join(', ')}`).toEqual([]);
  });
});
