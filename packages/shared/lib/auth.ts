import type { AuthUser } from "./types";

/** Where older builds kept the session (token included) in localStorage. */
export const LEGACY_SESSION_STORAGE_KEY = "dreamkit-session";

export function isAdmin(user: AuthUser | null): boolean {
  return user?.role === "admin";
}
