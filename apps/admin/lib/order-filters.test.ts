import { describe, expect, it } from "vitest";
import type { Order } from "@dreamkit/shared/lib/types";
import {
  EMPTY_ORDER_FILTERS,
  filterOrders,
  hasActiveFilters,
  pageNumbers,
  paginate,
} from "./order-filters";

function order(overrides: Partial<Order>): Order {
  return {
    id: "o",
    hash: "DK-00001-00001",
    status: "pending",
    isPaid: false,
    paymentMethod: "cash",
    orderType: "single",
    productDesignMode: "standard",
    createdAt: "2026-12-20T10:00:00",
    name: "Khách",
    phone: "0900000000",
    lines: [],
    subtotal: 0,
    discount: 0,
    total: 0,
    ...overrides,
  } as Order;
}

const orders = [
  order({ id: "a", hash: "DK-00001-11111", name: "Nguyễn Văn An", phone: "0901 234 567", createdAt: "2026-12-01T09:00:00" }),
  order({ id: "b", hash: "DK-00002-22222", status: "shipping", isPaid: true, paymentMethod: "bank", createdAt: "2026-12-10T09:00:00" }),
  order({ id: "c", hash: "DK-00003-33333", orderType: "team", email: "doi@club.vn", createdAt: "2026-12-20T23:30:00" }),
];

const ids = (list: Order[]) => list.map((o) => o.id);

describe("filterOrders", () => {
  it("returns everything newest first without filters", () => {
    expect(ids(filterOrders(orders, EMPTY_ORDER_FILTERS))).toEqual(["c", "b", "a"]);
  });

  it("searches code, name without accents, email and phone digits", () => {
    const by = (query: string) => ids(filterOrders(orders, { ...EMPTY_ORDER_FILTERS, query }));
    expect(by("22222")).toEqual(["b"]);
    expect(by("nguyen van")).toEqual(["a"]);
    expect(by("club")).toEqual(["c"]);
    expect(by("0901234")).toEqual(["a"]);
  });

  it("filters by status, payment and type", () => {
    expect(ids(filterOrders(orders, { ...EMPTY_ORDER_FILTERS, status: "shipping" }))).toEqual(["b"]);
    expect(ids(filterOrders(orders, { ...EMPTY_ORDER_FILTERS, paid: "unpaid" }))).toEqual(["c", "a"]);
    expect(ids(filterOrders(orders, { ...EMPTY_ORDER_FILTERS, paymentMethod: "bank" }))).toEqual(["b"]);
    expect(ids(filterOrders(orders, { ...EMPTY_ORDER_FILTERS, orderType: "team" }))).toEqual(["c"]);
  });

  it("includes whole days at both ends of the date range", () => {
    expect(ids(filterOrders(orders, { ...EMPTY_ORDER_FILTERS, from: "2026-12-10", to: "2026-12-20" }))).toEqual(["c", "b"]);
  });
});

describe("hasActiveFilters", () => {
  it("ignores blank search text", () => {
    expect(hasActiveFilters({ ...EMPTY_ORDER_FILTERS, query: "  " })).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_ORDER_FILTERS, status: "pending" })).toBe(true);
  });
});

describe("paginate", () => {
  const items = Array.from({ length: 23 }, (_, i) => i);

  it("slices a page and reports the range", () => {
    expect(paginate(items, 3)).toMatchObject({ items: [20, 21, 22], page: 3, pageCount: 3, start: 21, end: 23, total: 23 });
  });

  it("clamps out-of-range pages", () => {
    expect(paginate(items, 9).page).toBe(3);
    expect(paginate([], 2)).toMatchObject({ page: 1, pageCount: 1, start: 0, end: 0 });
  });
});

describe("pageNumbers", () => {
  it("collapses long ranges with gaps", () => {
    expect(pageNumbers(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageNumbers(6, 12)).toEqual([1, null, 5, 6, 7, null, 12]);
    expect(pageNumbers(1, 12)).toEqual([1, 2, 3, 4, null, 12]);
    expect(pageNumbers(12, 12)).toEqual([1, null, 9, 10, 11, 12]);
  });
});
