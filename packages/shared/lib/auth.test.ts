import { describe, expect, it } from "vitest";
import { mapApiUserToAuthUser } from "./auth-api";
import { isAdmin, parseAuthUser } from "./auth";

describe("mapApiUserToAuthUser", () => {
  it("maps admin role", () => {
    const user = mapApiUserToAuthUser({
      id: "abc123",
      email: "admin@dreamkit.local",
      name: "Admin",
      role: "admin",
      phone: "000",
      address: "System",
    });

    expect(user).toEqual({
      id: "abc123",
      email: "admin@dreamkit.local",
      name: "Admin",
      role: "admin",
      phone: "000",
      address: "System",
    });
    expect(isAdmin(user)).toBe(true);
  });

  it("maps user role to customer", () => {
    const user = mapApiUserToAuthUser({
      id: "user-1",
      email: "user@dreamkit.vn",
      name: "Customer",
      role: "user",
    });

    expect(user.role).toBe("customer");
    expect(isAdmin(user)).toBe(false);
  });
});

describe("parseAuthUser", () => {
  it("validates user shape", () => {
    expect(
      parseAuthUser({
        id: "1",
        name: "Test",
        email: "test@dreamkit.vn",
        role: "admin",
      }),
    ).not.toBeNull();
  });
});
