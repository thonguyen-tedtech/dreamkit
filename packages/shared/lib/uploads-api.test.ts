import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_UPLOAD_BYTES, uploadImageApi, validateImageFile } from "./uploads-api";

function file(type = "image/png", size = 10): File {
  return new File([new Uint8Array(size)], "a.png", { type });
}

describe("validateImageFile", () => {
  it("accepts supported images under the limit", () => {
    expect(validateImageFile(file())).toBeNull();
  });

  it("rejects unsupported types and oversized files", () => {
    expect(validateImageFile(file("application/pdf"))).toMatch(/JPG/);
    expect(validateImageFile(file("image/png", MAX_UPLOAD_BYTES + 1))).toMatch(/5MB/);
  });
});

describe("uploadImageApi", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("posts multipart form data without forcing a JSON content type", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ key: "uploads/x.webp", url: "https://img.example/uploads/x.webp" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await uploadImageApi(file());

    expect(result).toEqual({ ok: true, key: "uploads/x.webp", url: "https://img.example/uploads/x.webp" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/uploads/image");
    expect(init.body).toBeInstanceOf(FormData);
    // No JSON content type: the browser sets the multipart boundary.
    expect(init.headers).toEqual({ "X-Requested-With": "dreamkit" });
    expect(init.credentials).toBe("same-origin");
  });

  it("surfaces the API error message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        statusText: "Service Unavailable",
        json: async () => ({ message: "Image storage is not configured on the server." }),
      }),
    );

    expect(await uploadImageApi(file())).toEqual({
      ok: false,
      status: 503,
      message: "Image storage is not configured on the server.",
    });
  });

  it("asks the admin to sign in again when authentication fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(
      { message: "Unauthorized" },
      { status: 401 },
    )));

    expect(await uploadImageApi(file())).toEqual({
      ok: false,
      status: 401,
      message: "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại rồi thử tải ảnh.",
    });
  });

  it("does not call the API for invalid files", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await uploadImageApi(file("text/plain"));

    expect(result.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
