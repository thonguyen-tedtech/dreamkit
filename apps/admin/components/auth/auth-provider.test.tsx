import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminGuard } from "@/components/admin/admin-guard";
import { AuthProvider } from "./auth-provider";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/orders/",
  useRouter: () => ({ replace }),
}));

describe("restoring the admin session", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("fetch", fetchMock);
    window.history.replaceState(null, "", "/orders/?status=pending");
    container = document.createElement("div");
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.resetAllMocks();
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  async function loadOrdersPage() {
    await act(async () => {
      root.render(
        <AuthProvider>
          <AdminGuard>Danh sách đơn hàng</AdminGuard>
        </AuthProvider>,
      );
    });
  }

  it("restores a valid API session without a client-readable cookie", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        id: "admin-1",
        name: "Admin 100%",
        email: "admin@example.test",
        role: "admin",
      }),
    );

    await loadOrdersPage();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/users/me",
      expect.objectContaining({ credentials: "same-origin", cache: "no-store" }),
    );
    expect(container.textContent).toBe("Danh sách đơn hàng");
    expect(document.cookie).toBe("");
    expect(replace).not.toHaveBeenCalled();
  });

  it("redirects an expired session to login with the original page and filters", async () => {
    fetchMock.mockResolvedValue(Response.json({}, { status: 401 }));

    await loadOrdersPage();

    expect(container.textContent).not.toContain("Danh sách đơn hàng");
    expect(replace).toHaveBeenCalledWith("/login/?next=%2Forders%2F%3Fstatus%3Dpending");
  });
});
