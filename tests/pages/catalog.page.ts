import { expect, type Locator, type Page } from '@playwright/test';
import { parseUsd } from '../helpers/money';

export type SortOption =
  | 'title:asc'
  | 'title:desc'
  | 'price:asc'
  | 'price:desc'
  | 'rating:desc';

export class CatalogPage {
  readonly heading: Locator;
  readonly cartButton: Locator;
  readonly cartCount: Locator;
  readonly userSelect: Locator;
  readonly search: Locator;
  readonly sortSelect: Locator;
  readonly productGrid: Locator;
  readonly productCards: Locator;
  readonly noResults: Locator;
  readonly ordersButton: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Pixel Market', level: 1 });
    this.cartButton = page.getByTestId('cart-button');
    this.cartCount = page.getByTestId('cart-count');
    this.userSelect = page.getByTestId('user-select');
    this.search = page.getByTestId('search-input');
    this.sortSelect = page.getByTestId('sort-select');
    this.productGrid = page.getByTestId('product-grid');
    this.productCards = page.getByTestId('product-card');
    this.noResults = page.getByTestId('no-results');
    this.ordersButton = page.getByTestId('orders-button');
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
    await this.heading.waitFor();
  }

  async signInAs(name: string): Promise<void> {
    await this.userSelect.selectOption({ label: name });
  }

  private waitForCatalogResponse(): Promise<void> {
    return this.page
      .waitForResponse((response) => response.url().includes('/api/products') && response.ok())
      .then(() => undefined);
  }

  async setSearch(query: string): Promise<void> {
    const wait = this.waitForCatalogResponse();
    await this.search.fill(query);
    await wait;
    await this.page.waitForTimeout(300);
  }

  /** Narrow the grid to a title before adding to cart (catalog is paged). */
  async searchFor(title: string): Promise<void> {
    await this.setSearch(title);
    await expect(this.card(title)).toBeVisible();
  }

  async selectSort(value: SortOption): Promise<void> {
    const wait = this.waitForCatalogResponse();
    await this.sortSelect.selectOption(value);
    await wait;
  }

  async nextPage(): Promise<void> {
    const wait = this.waitForCatalogResponse();
    await this.page.getByTestId('next-page').click();
    await wait;
  }

  card(title: string): Locator {
    return this.productCards.filter({
      has: this.page.getByRole('heading', { name: title, level: 3 }),
    });
  }

  cardByProductId(productId: number): Locator {
    return this.page.locator(`[data-testid="product-card"][data-product-id="${productId}"]`);
  }

  async visibleTitles(): Promise<string[]> {
    return this.page.getByTestId('product-title').allTextContents();
  }

  async visiblePrices(): Promise<number[]> {
    const labels = await this.page.getByTestId('product-price').allTextContents();
    return labels.map(parseUsd);
  }

  async stockOnCard(title: string): Promise<number> {
    const card = this.card(title);
    await expect(card).toBeVisible();
    const out = card.getByTestId('out-of-stock');
    if (await out.isVisible()) {
      return 0;
    }
    const meta = card.locator('.meta', { hasText: 'left' });
    const text = await meta.textContent();
    const match = text?.match(/(\d+)\s+left/);
    return match ? Number(match[1]) : 0;
  }

  async addToCart(title: string): Promise<void> {
    await this.searchFor(title);
    await this.card(title).getByTestId('add-to-cart').click();
  }
}
