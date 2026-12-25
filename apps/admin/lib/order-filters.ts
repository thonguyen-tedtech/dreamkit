import type { ListOrdersQuery } from "@dreamkit/shared/lib/orders-api";
import type { OrderStatus, OrderType, PaymentMethod } from "@dreamkit/shared/lib/types";

export interface OrderFilters {
  /** Matches order code, customer name, phone or email. */
  readonly query: string;
  readonly status: OrderStatus | "all";
  readonly paid: "all" | "paid" | "unpaid";
  readonly paymentMethod: PaymentMethod | "all";
  readonly orderType: OrderType | "all";
  /** Inclusive local dates, `YYYY-MM-DD` (empty = no bound). */
  readonly from: string;
  readonly to: string;
}

export const EMPTY_ORDER_FILTERS: OrderFilters = {
  query: "",
  status: "all",
  paid: "all",
  paymentMethod: "all",
  orderType: "all",
  from: "",
  to: "",
};

export const ORDERS_PAGE_SIZE = 10;

export function hasActiveFilters(filters: OrderFilters): boolean {
  return (Object.keys(EMPTY_ORDER_FILTERS) as (keyof OrderFilters)[]).some(
    (key) => filters[key].trim() !== EMPTY_ORDER_FILTERS[key],
  );
}

/**
 * The API query for one page of the list. The date bounds are whole local
 * days, sent as ISO instants so the server compares in the admin's timezone.
 */
export function toListOrdersQuery(filters: OrderFilters, page: number, limit = ORDERS_PAGE_SIZE): ListOrdersQuery {
  const q = filters.query.trim();
  return {
    page,
    limit,
    ...(q ? { q } : {}),
    ...(filters.status !== "all" ? { status: filters.status } : {}),
    ...(filters.paid !== "all" ? { isPaid: filters.paid === "paid" } : {}),
    ...(filters.paymentMethod !== "all" ? { paymentMethod: filters.paymentMethod } : {}),
    ...(filters.orderType !== "all" ? { orderType: filters.orderType } : {}),
    ...(filters.from ? { from: new Date(`${filters.from}T00:00:00`).toISOString() } : {}),
    ...(filters.to ? { to: new Date(`${filters.to}T23:59:59.999`).toISOString() } : {}),
  };
}

/** Page numbers to show, with `null` for gaps: 1 … 4 5 6 … 12. */
export function pageNumbers(page: number, pageCount: number): (number | null)[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const pages = new Set([1, pageCount, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (page >= pageCount - 2) [pageCount - 3, pageCount - 2, pageCount - 1].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b);
  const result: (number | null)[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) result.push(null);
    result.push(p);
  });
  return result;
}
