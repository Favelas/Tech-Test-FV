import { test, expect } from '../fixtures/base.fixture';

test.describe('Catalog search and title sort @ui', () => {
  test('exact, partial, and developer search match with the stored casing', async ({ catalog }) => {
    await catalog.setSearch('Hollow Lantern');
    await expect(catalog.productCards).toHaveCount(1);
    await expect(catalog.card('Hollow Lantern')).toBeVisible();

    await catalog.setSearch('Lantern');
    await expect(catalog.productCards).toHaveCount(1);
    await expect(catalog.card('Hollow Lantern')).toBeVisible();

    await catalog.setSearch('Works');
    await expect(catalog.productCards).toHaveCount(1);
    await expect(catalog.card('Hollow Lantern')).toBeVisible();
  });

  test('title A→Z lists visible cards in locale order', async ({ catalog }) => {
    await catalog.selectSort('title:asc');
    const titles = await catalog.visibleTitles();
    const sorted = [...titles].sort((left, right) => left.localeCompare(right));
    expect(titles).toEqual(sorted);
  });
});
