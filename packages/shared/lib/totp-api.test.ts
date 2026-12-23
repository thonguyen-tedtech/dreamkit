import { afterEach, describe, expect, it, vi } from "vitest";
import {
  enableTotpApi,
  loginTotpApi,
  requestTotpResetApi,
  resetTotpApi,
  SIGN_IN_EXPIRED,
} from "./totp-api";

const respond = (status: number, body: unknown) =>
  vi.fn().mockResolvedValue({
    ok: status < 400,
    status,
    statusText: "",
    json: async () => body,
  });

describe("totp-api", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("logs in with mfaToken and a code (spaces stripped)", async () => {
    const fetchMock = respond(200, {
      accessToken: "jwt",
      user: { id: "u1", email: "a@b.vn", name: "A", role: "admin" },
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await loginTotpApi("mfa.token.x", "123 456");

    expect(result).toEqual({
      ok: true,
      data: { user: expect.objectContaining({ id: "u1", role: "admin" }) },
    });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/login/totp");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ mfaToken: "mfa.token.x", code: "123456" });
  });

  it("tells an expired password step apart from a wrong code", async () => {
    vi.stubGlobal("fetch", respond(401, { message: "Your sign-in expired. Enter your password again." }));
    expect(await loginTotpApi("t", "123456")).toMatchObject({ message: SIGN_IN_EXPIRED });

    vi.stubGlobal("fetch", respond(401, { message: "Invalid code" }));
    expect(await loginTotpApi("t", "123456")).toMatchObject({ message: expect.stringContaining("Mã không đúng") });
  });

  it("explains a lockout in Vietnamese", async () => {
    vi.stubGlobal("fetch", respond(429, { message: "Too many wrong codes" }));
    const result = await loginTotpApi("t", "123456");
    expect(result).toMatchObject({ ok: false, status: 429, message: expect.stringContaining("15 phút") });
  });

  it("uses endpoint-specific messages", async () => {
    vi.stubGlobal("fetch", respond(429, {}));
    expect(await requestTotpResetApi("t")).toMatchObject({ message: expect.stringContaining("một phút") });

    vi.stubGlobal("fetch", respond(400, {}));
    expect(await resetTotpApi("x")).toMatchObject({ message: expect.stringContaining("hết hạn") });
  });

  it("sends the CSRF header with the session cookie when enabling", async () => {
    const fetchMock = respond(204, undefined);
    vi.stubGlobal("fetch", fetchMock);

    expect(await enableTotpApi("654321")).toEqual({ ok: true, data: undefined });
    expect(fetchMock.mock.calls[0][1].credentials).toBe("same-origin");
    expect(fetchMock.mock.calls[0][1].headers["X-Requested-With"]).toBe("dreamkit");
  });
});
