import { describe, expect, it } from "vitest";
import { EMPTY_ORDER_FILTERS, hasActiveFilters, pageNumbers, toListOrdersQuery } from "./order-filters";

describe("toListOrdersQuery", () => {
  it("sends only the page without filters", () => {
    expect(toListOrdersQuery(EMPTY_ORDER_FILTERS, 1)).toEqual({ page: 1, limit: 10 });
  });

  it("maps every filter, trimming the search text", () => {
    expect(
      toListOrdersQuery(
        { query: " nguyen ", status: "shipping", paid: "unpaid", paymentMethod: "bank", orderType: "team", from: "", to: "" },
        3,
      ),
    ).toEqual({ page: 3, limit: 10, q: "nguyen", status: "shipping", isPaid: false, paymentMethod: "bank", orderType: "team" });
  });

  it("covers whole local days at both ends of the date range", () => {
    const query = toListOrdersQuery({ ...EMPTY_ORDER_FILTERS, from: "2026-12-10", to: "2026-12-20" }, 1);
    expect(query.from).toBe(new Date(2026, 11, 10, 0, 0, 0, 0).toISOString());
    expect(query.to).toBe(new Date(2026, 11, 20, 23, 59, 59, 999).toISOString());
  });
});

describe("hasActiveFilters", () => {
  it("ignores blank search text", () => {
    expect(hasActiveFilters({ ...EMPTY_ORDER_FILTERS, query: "  " })).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_ORDER_FILTERS, status: "pending" })).toBe(true);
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
