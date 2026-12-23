import type { Order, OrderStatus, OrderType, PaymentMethod } from "@dreamkit/shared/lib/types";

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

/** Lower-cases and strips Vietnamese diacritics so "nguyen" finds "Nguyễn". */
function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export function hasActiveFilters(filters: OrderFilters): boolean {
  return (Object.keys(EMPTY_ORDER_FILTERS) as (keyof OrderFilters)[]).some(
    (key) => filters[key].trim() !== EMPTY_ORDER_FILTERS[key],
  );
}

/** Orders matching every filter, newest first. */
export function filterOrders(orders: readonly Order[], filters: OrderFilters): Order[] {
  const query = normalize(filters.query.trim());
  const digits = filters.query.replace(/\D/g, "");
  const from = filters.from ? new Date(`${filters.from}T00:00:00`).getTime() : null;
  const to = filters.to ? new Date(`${filters.to}T23:59:59.999`).getTime() : null;

  return orders
    .filter((order) => {
      if (filters.status !== "all" && order.status !== filters.status) return false;
      if (filters.paid === "paid" && !order.isPaid) return false;
      if (filters.paid === "unpaid" && order.isPaid) return false;
      if (filters.paymentMethod !== "all" && order.paymentMethod !== filters.paymentMethod) return false;
      if (filters.orderType !== "all" && order.orderType !== filters.orderType) return false;

      const createdAt = new Date(order.createdAt).getTime();
      if (from !== null && createdAt < from) return false;
      if (to !== null && createdAt > to) return false;

      if (query) {
        const text = normalize([order.hash, order.name, order.email].filter(Boolean).join(" "));
        const phone = (order.phone ?? "").replace(/\D/g, "");
        if (!text.includes(query) && !(digits.length >= 3 && phone.includes(digits))) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export interface Page<T> {
  readonly items: T[];
  readonly page: number;
  readonly pageCount: number;
  readonly total: number;
  /** 1-based index of the first and last item shown (0 when empty). */
  readonly start: number;
  readonly end: number;
}

/** Slices one page, clamping `page` into range. */
export function paginate<T>(items: readonly T[], page: number, pageSize = ORDERS_PAGE_SIZE): Page<T> {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  const offset = (current - 1) * pageSize;
  const slice = items.slice(offset, offset + pageSize);
  return {
    items: slice,
    page: current,
    pageCount,
    total: items.length,
    start: slice.length ? offset + 1 : 0,
    end: offset + slice.length,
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
