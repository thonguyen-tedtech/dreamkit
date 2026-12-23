import { afterEach, describe, expect, it, vi } from "vitest";
import {
  deletePushSubscriptionApi,
  fetchVapidPublicKey,
  savePushSubscriptionApi,
  urlBase64ToUint8Array,
} from "./notifications-api";

const ok = (body: unknown, status = 200) =>
  vi.fn().mockResolvedValue({ ok: true, status, json: async () => body });

describe("notifications-api", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("decodes URL-safe base64 VAPID keys", () => {
    expect(Array.from(urlBase64ToUint8Array("AQID-_8"))).toEqual([1, 2, 3, 251, 255]);
  });

  it("fetches the VAPID public key with the session cookie", async () => {
    const fetchMock = ok({ publicKey: "BKey" });
    vi.stubGlobal("fetch", fetchMock);

    expect(await fetchVapidPublicKey()).toEqual({ ok: true, data: "BKey" });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/notifications/vapid-public-key");
    expect(fetchMock.mock.calls[0][1].credentials).toBe("same-origin");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it("saves only endpoint and keys of the browser subscription", async () => {
    const fetchMock = ok(undefined, 204);
    vi.stubGlobal("fetch", fetchMock);

    await savePushSubscriptionApi({
      endpoint: "https://push.example/1",
      keys: { p256dh: "p", auth: "a" },
      expirationTime: null,
    } as never);

    const init = fetchMock.mock.calls[0][1];
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      endpoint: "https://push.example/1",
      keys: { p256dh: "p", auth: "a" },
    });
  });

  it("deletes a subscription by endpoint", async () => {
    const fetchMock = ok(undefined, 204);
    vi.stubGlobal("fetch", fetchMock);

    await deletePushSubscriptionApi("https://push.example/1");

    expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ endpoint: "https://push.example/1" });
  });
});
