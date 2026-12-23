import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

type Handler = (event: Record<string, unknown>) => void;

/** Loads public/sw.js into a fake service-worker global and returns its handlers. */
function loadServiceWorker(windows: Array<{ url: string; focus: () => Promise<void>; navigate: (u: string) => Promise<void> }> = []) {
  const handlers: Record<string, Handler> = {};
  const showNotification = vi.fn().mockResolvedValue(undefined);
  const openWindow = vi.fn().mockResolvedValue(undefined);
  const self = {
    location: { origin: "https://admin.example" },
    registration: { showNotification },
    clients: { claim: vi.fn(), matchAll: vi.fn().mockResolvedValue(windows), openWindow },
    skipWaiting: vi.fn(),
    addEventListener: (type: string, handler: Handler) => {
      handlers[type] = handler;
    },
  };
  runInNewContext(readFileSync(join(__dirname, "../public/sw.js"), "utf8"), { self, URL });
  return { handlers, showNotification, openWindow };
}

function fire(handler: Handler, extra: Record<string, unknown>) {
  let pending: Promise<unknown> = Promise.resolve();
  handler({ ...extra, waitUntil: (p: Promise<unknown>) => (pending = p) });
  return pending;
}

describe("admin service worker", () => {
  it("shows the pushed order notification with its target url", async () => {
    const { handlers, showNotification } = loadServiceWorker();
    const payload = { title: "Đơn hàng mới · DK-1", body: "Jane · 420.000đ", url: "/orders/", tag: "order-1" };

    await fire(handlers.push, { data: { json: () => payload, text: () => "" } });

    expect(showNotification).toHaveBeenCalledWith(
      "Đơn hàng mới · DK-1",
      expect.objectContaining({ body: "Jane · 420.000đ", tag: "order-1", data: { url: "/orders/" } }),
    );
  });

  it("falls back to plain text payloads", async () => {
    const { handlers, showNotification } = loadServiceWorker();

    await fire(handlers.push, {
      data: { json: () => { throw new Error("not json"); }, text: () => "hello" },
    });

    expect(showNotification).toHaveBeenCalledWith("Dreamkit Admin", expect.objectContaining({ body: "hello" }));
  });

  it("focuses an open admin window and navigates it on click", async () => {
    const win = { url: "https://admin.example/products/", focus: vi.fn().mockResolvedValue(undefined), navigate: vi.fn().mockResolvedValue(undefined) };
    const { handlers, openWindow } = loadServiceWorker([win]);
    const close = vi.fn();

    await fire(handlers.notificationclick, { notification: { close, data: { url: "/contacts/" } } });

    expect(close).toHaveBeenCalled();
    expect(win.focus).toHaveBeenCalled();
    expect(win.navigate).toHaveBeenCalledWith("https://admin.example/contacts/");
    expect(openWindow).not.toHaveBeenCalled();
  });

  it("opens a new window when none is open", async () => {
    const { handlers, openWindow } = loadServiceWorker();

    await fire(handlers.notificationclick, { notification: { close: vi.fn(), data: { url: "/orders/" } } });

    expect(openWindow).toHaveBeenCalledWith("https://admin.example/orders/");
  });
});
