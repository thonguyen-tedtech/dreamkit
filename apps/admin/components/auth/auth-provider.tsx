"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { LoginValues } from "@dreamkit/shared/lib/auth-validation";
import { getMeApi, loginApi, logoutApi, type AuthSession } from "@dreamkit/shared/lib/auth-api";
import { loginTotpApi } from "@dreamkit/shared/lib/totp-api";
import {
  clearSessionCookie,
  isAdmin,
  LEGACY_SESSION_STORAGE_KEY,
  writeSessionCookie,
} from "@dreamkit/shared/lib/auth";
import type { AuthUser } from "@dreamkit/shared/lib/types";
import { AuthContext, type AuthContextValue, type SignInResult } from "./auth-context";

const NOT_ADMIN_MESSAGE = "Tài khoản này không có quyền quản trị.";

/** Older builds stored the token in localStorage; never leave it there. */
function forgetLegacyStoredSession() {
  try {
    window.localStorage.removeItem(LEGACY_SESSION_STORAGE_KEY);
  } catch {
    // Storage unavailable: nothing to clear.
  }
}

/**
 * Admin session. The token is an HttpOnly cookie set by the API, so no page
 * script can read it; this provider only tracks who is signed in, restoring
 * that on load from `GET /users/me`. Non-admin accounts are rejected at
 * sign-in so only admins ever hold a session in this app.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const persistSession = useCallback((session: AuthSession | null) => {
    setUser(session?.user ?? null);
    forgetLegacyStoredSession();
    if (session) {
      writeSessionCookie(session.user);
    } else {
      clearSessionCookie();
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    forgetLegacyStoredSession();

    async function restoreSession() {
      const me = await getMeApi();
      if (cancelled) {
        return;
      }

      persistSession(me.ok && isAdmin(me.user) ? { user: me.user } : null);
      setIsLoading(false);
    }

    void restoreSession();

    return () => {
      cancelled = true;
    };
  }, [persistSession]);

  /** Keeps the session only for admin accounts. */
  const acceptSession = useCallback(
    (session: AuthSession): SignInResult => {
      if (!isAdmin(session.user)) {
        return { ok: false, message: NOT_ADMIN_MESSAGE, code: "not_admin" };
      }
      persistSession(session);
      return { ok: true, user: session.user };
    },
    [persistSession],
  );

  const signIn = useCallback(
    async (values: LoginValues): Promise<SignInResult> => {
      const result = await loginApi(values);
      if (!result.ok) {
        return { ok: false, message: result.message, code: result.code };
      }

      if (result.mfaRequired) {
        return { ok: "mfa", mfaToken: result.mfaToken };
      }

      return acceptSession(result.session);
    },
    [acceptSession],
  );

  const completeTotpSignIn = useCallback(
    async (mfaToken: string, code: string): Promise<SignInResult> => {
      const result = await loginTotpApi(mfaToken, code);
      if (!result.ok) {
        return { ok: false, message: result.message };
      }
      return acceptSession(result.data);
    },
    [acceptSession],
  );

  const logout = useCallback(() => {
    persistSession(null);
    void logoutApi();
  }, [persistSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isAdmin: isAdmin(user),
      isLoading,
      signIn,
      completeTotpSignIn,
      logout,
    }),
    [user, isLoading, signIn, completeTotpSignIn, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
