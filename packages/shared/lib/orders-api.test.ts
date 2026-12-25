import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createOrderApi,
  fetchOrdersApi,
  mapApiOrderToOrder,
  trackOrderByHashApi,
  type ApiOrder,
} from "./orders-api";

const API_ORDER: ApiOrder = {
  id: "6a4b68f19d7d69258ee3978f",
  user: {
    id: "user-1",
    email: "jane@dreamkit.vn",
    name: "Jane Doe",
    role: "user",
    phone: "+1-555-0100",
  },
  items: [
    {
      product: { id: "product-1", name: "Set Concept Argentina" },
      unitPrice: 220_000,
      customizationDetails: [{ size: "M", quantity: 2 }],
    },
  ],
  status: "pending",
  orderType: "single",
  productDesignMode: "standard",
  totalAmount: 420_000,
  discount: 20_000,
  discountCode: "SUMMER10",
  discountPercent: 0,
  paymentMethod: "cash",
  isPaid: false,
  hash: "abc-123",
  address: "123 Main St, Springfield",
  note: "Leave at front desk",
  createdAt: "2026-01-01T00:00:00.000Z",
};

describe("mapApiOrderToOrder", () => {
  it("maps API fields to the storefront order model", () => {
    const order = mapApiOrderToOrder(API_ORDER);

    expect(order).toEqual({
      id: API_ORDER.id,
      hash: "abc-123",
      userId: "user-1",
      name: "Jane Doe",
      phone: "+1-555-0100",
      email: "jane@dreamkit.vn",
      address: "123 Main St, Springfield",
      lines: [
        {
          productId: "product-1",
          productName: "Set Concept Argentina",
          unitPrice: 220_000,
          customizationDetails: [{ size: "M", quantity: 2 }],
          lineTotal: 440_000,
        },
      ],
      subtotal: 440_000,
      discountCode: "SUMMER10",
      discountPercent: 0,
      discount: 20_000,
      total: 420_000,
      paymentMethod: "cash",
      isPaid: false,
      status: "pending",
      orderType: "single",
      productDesignMode: "standard",
      createdAt: "2026-01-01T00:00:00.000Z",
      note: "Leave at front desk",
    });
  });

  it("falls back to the order's own name/phone/email over the populated user", () => {
    const order = mapApiOrderToOrder({
      ...API_ORDER,
      name: "Guest Name",
      phone: "+1-000-0000",
      email: "guest@dreamkit.vn",
    });

    expect(order.name).toBe("Guest Name");
    expect(order.phone).toBe("+1-000-0000");
    expect(order.email).toBe("guest@dreamkit.vn");
  });

  it("handles an unpopulated product reference", () => {
    const order = mapApiOrderToOrder({
      ...API_ORDER,
      items: [
        {
          product: "product-2",
          unitPrice: 100_000,
          customizationDetails: [{ size: "L", quantity: 1 }],
        },
      ],
    });

    expect(order.lines[0]).toEqual({
      productId: "product-2",
      productName: "Sản phẩm",
      unitPrice: 100_000,
      customizationDetails: [{ size: "L", quantity: 1 }],
      lineTotal: 100_000,
    });
  });

  it("sums quantities across multiple customization details for the line total", () => {
    const order = mapApiOrderToOrder({
      ...API_ORDER,
      items: [
        {
          product: { id: "product-1", name: "Set Concept Argentina" },
          unitPrice: 100_000,
          customizationDetails: [
            { size: "M", name: "RONALDO", jerseyNumber: "7", quantity: 2 },
            { size: "L", quantity: 3 },
          ],
        },
      ],
    });

    expect(order.lines[0].lineTotal).toBe(500_000);
  });

  it("maps a line's isPreOrder flag", () => {
    const order = mapApiOrderToOrder({
      ...API_ORDER,
      items: [{ ...API_ORDER.items[0], isPreOrder: true }],
    });

    expect(order.lines[0].isPreOrder).toBe(true);
  });
});

describe("createOrderApi", () => {
  const fetchMock = vi.fn();

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("posts the order payload and maps the response", async () => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => API_ORDER,
    });

    const result = await createOrderApi({
      items: [{ productId: "product-1", customizationDetails: [{ size: "M", quantity: 2 }] }],
      paymentMethod: "cash",
      address: "123 Main St, Springfield",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.order.id).toBe(API_ORDER.id);
      expect(result.order.total).toBe(420_000);
    }

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      items: [{ productId: "product-1", customizationDetails: [{ size: "M", quantity: 2 }] }],
      paymentMethod: "cash",
      address: "123 Main St, Springfield",
    });
  });

  it("returns the backend's error message on failure", async () => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ message: "name and phone are required for a guest order" }),
    });

    const result = await createOrderApi({
      items: [{ productId: "product-1", customizationDetails: [{ size: "M", quantity: 1 }] }],
      paymentMethod: "cash",
      address: "123 Main St, Springfield",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toBe("name and phone are required for a guest order");
    }
  });
});

describe("fetchOrdersApi", () => {
  const fetchMock = vi.fn();

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  const META = { page: 2, limit: 10, total: 11, totalPages: 2 };

  it("maps one page of orders with its metadata", async () => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: [API_ORDER], meta: META }),
    });

    const result = await fetchOrdersApi();

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.orders).toHaveLength(1);
      expect(result.orders[0]?.id).toBe(API_ORDER.id);
      expect(result.meta).toEqual(META);
    }

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/orders$/);
    expect(init.credentials).toBe("same-origin");
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it("sends the page and filters, leaving out empty ones", async () => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: [], meta: META }) });

    await fetchOrdersApi({ page: 2, limit: 10, q: "Nguyễn", status: "pending", isPaid: false, orderType: undefined, from: "" });

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    const params = new URL(url, "http://x").searchParams;
    expect(Object.fromEntries(params)).toEqual({ page: "2", limit: "10", q: "Nguyễn", status: "pending", isPaid: "false" });
  });
});

describe("trackOrderByHashApi", () => {
  const fetchMock = vi.fn();

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("fetches the order by hash without auth headers", async () => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => API_ORDER,
    });

    const result = await trackOrderByHashApi("abc-123");

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.order.hash).toBe("abc-123");
    }

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/api/orders/track/abc-123");
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it("returns the backend's not-found message on failure", async () => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ message: 'Order with hash "bad-hash" not found' }),
    });

    const result = await trackOrderByHashApi("bad-hash");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(404);
      expect(result.message).toBe('Order with hash "bad-hash" not found');
    }
  });
});
