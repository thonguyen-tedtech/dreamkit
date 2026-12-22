import { describe, expect, it } from "vitest";
import { ADMIN_HOME_PATH } from "./auth";
import { getPostLoginRedirect } from "./auth-redirect";

describe("getPostLoginRedirect", () => {
  it("sends admins to the admin dashboard", () => {
    expect(
      getPostLoginRedirect({
        id: "admin",
        name: "Admin",
        email: "admin@dreamkit.vn",
        role: "admin",
      }),
    ).toBe(ADMIN_HOME_PATH);
    expect(ADMIN_HOME_PATH).toMatch(/^https?:\/\/.+\/$/);
  });

  it("keeps customers on the current page", () => {
    expect(
      getPostLoginRedirect({
        id: "user-1",
        name: "Customer",
        email: "user@dreamkit.vn",
        role: "customer",
      }),
    ).toBeNull();
  });
});
