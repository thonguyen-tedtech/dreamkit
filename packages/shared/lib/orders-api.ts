import { apiFetch } from "./api-client";
import type { ApiUser } from "./auth-api";
import { resolveProductImage } from "./products-api";
import type {
  BankTransferInstructions,
  Order,
  OrderCustomizationDetail,
  OrderLine,
  OrderStatus,
  OrderType,
  PaymentMethod,
  ProductDesignMode,
} from "./types";

/** Product reference embedded in an order item; populated by the backend. */
export interface ApiOrderProductRef {
  readonly id: string;
  readonly name: string;
  readonly image?: string;
}

/** Order line shape returned by the NestJS orders API. */
export interface ApiOrderItem {
  readonly product?: ApiOrderProductRef | string;
  readonly productName?: string;
  /** Colour picked, a product colour key; null for lines that never had one. */
  readonly color?: string | null;
  /** The product's picture in that colour, else its cover (set by the API). */
  readonly image?: string | null;
  readonly unitPrice: number;
  readonly customizationDetails: readonly OrderCustomizationDetail[];
  /** Fixed at time of purchase by the backend from the product's pre-order state then. */
  readonly isPreOrder?: boolean;
}

/** Order shape returned by the NestJS orders API. */
export interface ApiOrder {
  readonly id: string;
  readonly user?: ApiUser | string | null;
  readonly items: readonly ApiOrderItem[];
  readonly status: string;
  readonly totalAmount: number;
  readonly discount: number;
  readonly discountCode?: string;
  readonly discountPercent?: number;
  readonly paymentMethod: string;
  readonly isPaid: boolean;
  readonly payment?: BankTransferInstructions | null;
  readonly hash: string;
  readonly name?: string;
  readonly phone?: string;
  readonly email?: string;
  readonly address?: string;
  readonly note?: string;
  readonly orderType: string;
  readonly productDesignMode: string;
  readonly customDesignImages?: readonly string[];
  readonly trackingNumber?: string;
  readonly confirmedAt?: string;
  readonly productionCompletedAt?: string;
  readonly printingCompletedAt?: string;
  readonly shippingCompletedAt?: string;
  readonly createdAt: string;
  readonly updatedAt?: string;
}

function lineImage(item: ApiOrderItem, product: ApiOrderProductRef | null): string | undefined {
  const image = item.image ?? product?.image;
  return image ? resolveProductImage(image) : undefined;
}

function mapOrderItem(item: ApiOrderItem): OrderLine {
  const product = typeof item.product === "string" ? null : (item.product ?? null);
  const totalQuantity = item.customizationDetails.reduce((sum, detail) => sum + detail.quantity, 0);
  return {
    productId: product?.id ?? (typeof item.product === "string" ? item.product : ""),
    productName: item.productName ?? product?.name ?? "Sản phẩm",
    productImage: lineImage(item, product),
    color: item.color ?? undefined,
    unitPrice: item.unitPrice,
    customizationDetails: item.customizationDetails,
    lineTotal: item.unitPrice * totalQuantity,
    isPreOrder: item.isPreOrder,
  };
}

/** Maps a backend order record (populated) to the frontend order model. */
export function mapApiOrderToOrder(apiOrder: ApiOrder): Order {
  const user = typeof apiOrder.user === "string" ? null : apiOrder.user;
  const lines = apiOrder.items.map(mapOrderItem);
  const subtotal = lines.reduce((total, line) => total + line.lineTotal, 0);

  return {
    id: apiOrder.id,
    hash: apiOrder.hash,
    userId: user?.id ?? (typeof apiOrder.user === "string" ? apiOrder.user : undefined),
    name: apiOrder.name ?? user?.name,
    phone: apiOrder.phone ?? user?.phone,
    email: apiOrder.email ?? user?.email,
    address: apiOrder.address,
    lines,
    subtotal,
    discountCode: apiOrder.discountCode,
    discountPercent: apiOrder.discountPercent,
    discount: apiOrder.discount ?? 0,
    total: apiOrder.totalAmount,
    paymentMethod: apiOrder.paymentMethod as PaymentMethod,
    isPaid: apiOrder.isPaid,
    payment: apiOrder.payment ?? undefined,
    status: apiOrder.status as OrderStatus,
    orderType: apiOrder.orderType as OrderType,
    productDesignMode: apiOrder.productDesignMode as ProductDesignMode,
    customDesignImages: apiOrder.customDesignImages,
    trackingNumber: apiOrder.trackingNumber,
    confirmedAt: apiOrder.confirmedAt,
    productionCompletedAt: apiOrder.productionCompletedAt,
    printingCompletedAt: apiOrder.printingCompletedAt,
    shippingCompletedAt: apiOrder.shippingCompletedAt,
    createdAt: apiOrder.createdAt,
    note: apiOrder.note,
  };
}

export interface CreateOrderItemInput {
  /** Catalog product reference; omitted for custom-design orders, which have no catalog product. */
  readonly productId?: string;
  /** Colour the customer picked, one of the product's colours. */
  readonly color?: string;
  readonly customizationDetails: readonly OrderCustomizationDetail[];
}

/** Fields the checkout form submits to create an order. */
export interface CreateOrderInput {
  readonly items: readonly CreateOrderItemInput[];
  readonly paymentMethod: PaymentMethod;
  /** Delivery address; required by the backend for every order. */
  readonly address: string;
  readonly discount?: number;
  readonly discountCode?: string;
  /** Required when no bearer token is sent (guest order). */
  readonly name?: string;
  /** Required when no bearer token is sent (guest order). */
  readonly phone?: string;
  readonly email?: string;
  readonly note?: string;
  /** Defaults to "single" on the backend when omitted. */
  readonly orderType?: OrderType;
  /** Defaults to "standard" on the backend when omitted. */
  readonly productDesignMode?: ProductDesignMode;
  /** Order price before discounts. Required when productDesignMode is "custom"; must be omitted when "standard". */
  readonly customPrice?: number;
  /** Links to the custom design images. At least one required when productDesignMode is "custom". */
  readonly customDesignImages?: readonly string[];
}

export interface OrderMutationSuccess {
  readonly ok: true;
  readonly order: Order;
}

export interface OrderMutationFailure {
  readonly ok: false;
  readonly status: number;
  readonly message: string;
}

export type OrderMutationResult = OrderMutationSuccess | OrderMutationFailure;

/**
 * Creates an order. With a session cookie (admin) it's linked to that
 * account; without one it's a guest order and `name`/`phone` are required.
 */
export async function createOrderApi(
  input: CreateOrderInput,
): Promise<OrderMutationResult> {
  const result = await apiFetch<ApiOrder>("/api/orders", {
    method: "POST",
    body: JSON.stringify(input),
  });

  if (!result.ok) {
    return { ok: false, status: result.status, message: result.message };
  }

  return { ok: true, order: mapApiOrderToOrder(result.data) };
}

/** Looks up a single order by its public tracking hash. No auth required. */
export async function trackOrderByHashApi(hash: string): Promise<OrderMutationResult> {
  const result = await apiFetch<ApiOrder>(`/api/orders/track/${encodeURIComponent(hash)}`, {
    method: "GET",
  });

  if (!result.ok) {
    return { ok: false, status: result.status, message: result.message };
  }

  return { ok: true, order: mapApiOrderToOrder(result.data) };
}

/** Filters and page for the order list; every field is optional. */
export interface ListOrdersQuery {
  readonly page?: number;
  readonly limit?: number;
  /** Order code, customer name or email (accents ignored), or 3+ phone digits. */
  readonly q?: string;
  readonly status?: OrderStatus;
  readonly isPaid?: boolean;
  readonly paymentMethod?: PaymentMethod;
  readonly orderType?: OrderType;
  /** ISO date-times bounding createdAt (inclusive). */
  readonly from?: string;
  readonly to?: string;
}

export interface OrdersPageMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface FetchOrdersSuccess {
  readonly ok: true;
  readonly orders: readonly Order[];
  readonly meta: OrdersPageMeta;
}

export interface FetchOrdersFailure {
  readonly ok: false;
  readonly message: string;
}

export type FetchOrdersResult = FetchOrdersSuccess | FetchOrdersFailure;

function ordersQueryString(query: ListOrdersQuery): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

/**
 * One page of orders for the signed-in account (every order if admin),
 * newest first. Requires the session cookie.
 */
export async function fetchOrdersApi(query: ListOrdersQuery = {}): Promise<FetchOrdersResult> {
  const result = await apiFetch<{ readonly data: readonly ApiOrder[]; readonly meta: OrdersPageMeta }>(
    `/api/orders${ordersQueryString(query)}`,
    { method: "GET" },
  );

  if (!result.ok) {
    return { ok: false, message: result.message };
  }

  return { ok: true, orders: result.data.data.map(mapApiOrderToOrder), meta: result.data.meta };
}

export interface OrderSummary {
  readonly total: number;
  readonly pending: number;
  /** Sum over orders that are not cancelled. */
  readonly revenue: number;
}

export type FetchOrderSummaryResult =
  | { readonly ok: true; readonly summary: OrderSummary }
  | { readonly ok: false; readonly message: string };

/** Dashboard counts and revenue over every order. Admin only. */
export async function fetchOrderSummaryApi(): Promise<FetchOrderSummaryResult> {
  const result = await apiFetch<OrderSummary>("/api/orders/summary", { method: "GET" });
  return result.ok ? { ok: true, summary: result.data } : { ok: false, message: result.message };
}

export interface UpdateOrderInput {
  readonly status?: OrderStatus;
  readonly paymentMethod?: PaymentMethod;
  readonly isPaid?: boolean;
  /** Required (here or already on the order) when status is set to "delivered". */
  readonly trackingNumber?: string;
}

/** Updates an order's status/payment fields. Admin only. */
export async function updateOrderApi(
  id: string,
  input: UpdateOrderInput,
): Promise<OrderMutationResult> {
  const result = await apiFetch<ApiOrder>(`/api/orders/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });

  if (!result.ok) {
    return { ok: false, status: result.status, message: result.message };
  }

  return { ok: true, order: mapApiOrderToOrder(result.data) };
}

export interface DeleteOrderSuccess {
  readonly ok: true;
}

export interface DeleteOrderFailure {
  readonly ok: false;
  readonly status: number;
  readonly message: string;
}

export type DeleteOrderResult = DeleteOrderSuccess | DeleteOrderFailure;

/** Deletes an order. Admin only. */
export async function deleteOrderApi(
  id: string,
): Promise<DeleteOrderResult> {
  const result = await apiFetch<undefined>(`/api/orders/${id}`, {
    method: "DELETE",
  });

  if (!result.ok) {
    return { ok: false, status: result.status, message: result.message };
  }

  return { ok: true };
}
