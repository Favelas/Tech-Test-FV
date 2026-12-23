import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import type {
  Cart,
  CheckoutResponse,
  OrderDetail,
  OrderSummary,
  Product,
  ProductListResponse,
} from './types';

export type ProductQuery = {
  search?: string;
  sort?: 'title' | 'price' | 'rating';
  order?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
};

/** Thin client for the Pixel Market API. User identity is the X-User-Id header. */
export class StoreClient {
  constructor(private readonly request: APIRequestContext) {}

  reset(): Promise<APIResponse> {
    return this.request.post('/api/reset');
  }

  health(): Promise<APIResponse> {
    return this.request.get('/api/health');
  }

  async products(query: ProductQuery = {}): Promise<ProductListResponse> {
    const params = new URLSearchParams();
    if (query.search !== undefined) params.set('search', query.search);
    if (query.sort) params.set('sort', query.sort);
    if (query.order) params.set('order', query.order);
    if (query.page !== undefined) params.set('page', String(query.page));
    if (query.pageSize !== undefined) params.set('pageSize', String(query.pageSize));

    const qs = params.toString();
    const response = await this.request.get(qs ? `/api/products?${qs}` : '/api/products');
    expect(response.ok(), await response.text()).toBeTruthy();
    return response.json() as Promise<ProductListResponse>;
  }

  async product(productId: number): Promise<Product> {
    const response = await this.request.get(`/api/products/${productId}`);
    expect(response.ok(), await response.text()).toBeTruthy();
    return response.json() as Promise<Product>;
  }

  async cartJson(userId: number): Promise<Cart> {
    const response = await this.cart(userId);
    expect(response.ok(), await response.text()).toBeTruthy();
    return response.json() as Promise<Cart>;
  }

  cart(userId: number): Promise<APIResponse> {
    return this.request.get('/api/cart', { headers: this.user(userId) });
  }

  addItem(userId: number, productId: number, quantity: number): Promise<APIResponse> {
    return this.request.post('/api/cart/items', {
      headers: this.user(userId),
      data: { productId, quantity },
    });
  }

  updateQuantity(userId: number, productId: number, quantity: number): Promise<APIResponse> {
    return this.request.patch(`/api/cart/items/${productId}`, {
      headers: this.user(userId),
      data: { quantity },
    });
  }

  applyCoupon(userId: number, code: string): Promise<APIResponse> {
    return this.request.post('/api/cart/coupon', {
      headers: this.user(userId),
      data: { code },
    });
  }

  removeCoupon(userId: number): Promise<APIResponse> {
    return this.request.delete('/api/cart/coupon', { headers: this.user(userId) });
  }

  removeItem(userId: number, productId: number): Promise<APIResponse> {
    return this.request.delete(`/api/cart/items/${productId}`, {
      headers: this.user(userId),
    });
  }

  checkout(userId: number, email: string): Promise<APIResponse> {
    return this.request.post('/api/checkout', {
      headers: this.user(userId),
      data: { email },
    });
  }

  checkoutBody(userId: number, data: unknown): Promise<APIResponse> {
    return this.request.post('/api/checkout', {
      headers: this.user(userId),
      data,
    });
  }

  async checkoutJson(userId: number, email: string): Promise<CheckoutResponse> {
    const response = await this.checkout(userId, email);
    expect(response.ok(), await response.text()).toBeTruthy();
    return response.json() as Promise<CheckoutResponse>;
  }

  async orders(userId: number): Promise<OrderSummary[]> {
    const response = await this.request.get('/api/orders', { headers: this.user(userId) });
    expect(response.ok(), await response.text()).toBeTruthy();
    return response.json() as Promise<OrderSummary[]>;
  }

  order(userId: number, orderId: number): Promise<APIResponse> {
    return this.request.get(`/api/orders/${orderId}`, { headers: this.user(userId) });
  }

  async orderJson(userId: number, orderId: number): Promise<OrderDetail> {
    const response = await this.order(userId, orderId);
    expect(response.ok(), await response.text()).toBeTruthy();
    return response.json() as Promise<OrderDetail>;
  }

  private user(userId: number): { 'X-User-Id': string } {
    return { 'X-User-Id': String(userId) };
  }
}
