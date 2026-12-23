export type Product = {
  id: number;
  title: string;
  developer: string;
  genre: string;
  price: number;
  stock: number;
  rating: number;
};

export type ProductListResponse = {
  data: Product[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type CartLine = {
  productId: number;
  title: string;
  unitPrice: number;
  quantity: number;
  stock: number;
};

export type Cart = {
  items: CartLine[];
  coupon: string | null;
  subtotal: number;
  discount: number;
  total: number;
};

export type CheckoutResponse = {
  orderId: number;
  items: CartLine[];
  coupon: string | null;
  subtotal: number;
  discount: number;
  total: number;
};

export type OrderSummary = {
  id: number;
  user_id: number;
  email: string;
  subtotal: number;
  discount: number;
  total: number;
  coupon_code: string | null;
  created_at: string;
};

export type OrderDetail = OrderSummary & {
  items: Array<{
    product_id: number;
    title: string;
    unit_price: number;
    quantity: number;
  }>;
};

export type ApiError = { error: string };