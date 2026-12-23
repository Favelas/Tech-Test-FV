import type { Locator, Page } from '@playwright/test';

export class CartPage {
  readonly panel: Locator;
  readonly items: Locator;
  readonly couponInput: Locator;
  readonly applyCouponButton: Locator;
  readonly couponMessage: Locator;
  readonly emailInput: Locator;
  readonly checkoutButton: Locator;
  readonly checkoutMessage: Locator;
  readonly subtotal: Locator;
  readonly discount: Locator;
  readonly total: Locator;

  constructor(private readonly page: Page) {
    this.panel = page.getByTestId('cart-panel');
    this.items = page.getByTestId('cart-item');
    this.couponInput = page.getByTestId('coupon-input');
    this.applyCouponButton = page.getByTestId('apply-coupon');
    this.couponMessage = page.getByTestId('coupon-message');
    this.emailInput = page.getByTestId('email-input');
    this.checkoutButton = page.getByTestId('checkout-button');
    this.checkoutMessage = page.getByTestId('checkout-message');
    this.subtotal = page.getByTestId('subtotal');
    this.discount = page.getByTestId('discount');
    this.total = page.getByTestId('total');
  }

  async open(): Promise<void> {
    await this.page.getByTestId('cart-button').click();
    await this.panel.waitFor({ state: 'visible' });
  }

  line(title: string): Locator {
    return this.items.filter({ hasText: title });
  }

  async setQuantity(title: string, quantity: number): Promise<void> {
    const input = this.line(title).getByTestId('cart-qty');
    await input.fill(String(quantity));
    await input.blur();
  }

  async remove(title: string): Promise<void> {
    await this.line(title).getByTestId('remove-item').click();
  }

  async applyCoupon(code: string): Promise<void> {
    await this.couponInput.fill(code);
    await this.applyCouponButton.click();
  }

  async placeOrder(email: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.checkoutButton.click();
  }
}
