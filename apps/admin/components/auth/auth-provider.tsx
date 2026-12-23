"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { LoginValues } from "@dreamkit/shared/lib/auth-validation";
import { getMeApi, loginApi, logoutApi, type AuthSession } from "@dreamkit/shared/lib/auth-api";
import { loginTotpApi } from "@dreamkit/shared/lib/totp-api";
import {
  clearSessionCookie,
  isAdmin,
  parseSession,
  SESSION_STORAGE_KEY,
  writeSessionCookie,
} from "@dreamkit/shared/lib/auth";
import type { AuthUser } from "@dreamkit/shared/lib/types";
import { AuthContext, type AuthContextValue, type SignInResult } from "./auth-context";

const NOT_ADMIN_MESSAGE = "Tài khoản này không có quyền quản trị.";

function readStoredSession(): AuthSession | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const stored = window.localStorage.getItem(SESSION_STORAGE_KEY);
    return stored ? parseSession(JSON.parse(stored)) : null;
  } catch {
    return null;
  }
}

/**
 * Admin session: restores a stored session on load (re-validated against
 * `GET /users/me`), and signs in with email/password. Non-admin accounts are
 * rejected at sign-in so only admins ever hold a session in this app.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const persistSession = useCallback((session: AuthSession | null) => {
    setUser(session?.user ?? null);
    setAccessToken(session?.accessToken ?? null);

    try {
      if (session) {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
        writeSessionCookie(session.user);
      } else {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
        clearSessionCookie();
      }
    } catch {
      // Ignore storage failures.
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      const stored = readStoredSession();
      if (!stored) {
        clearSessionCookie();
        setIsLoading(false);
        return;
      }

      const me = await getMeApi(stored.accessToken);
      if (cancelled) {
        return;
      }

      persistSession(
        me.ok && isAdmin(me.user) ? { user: me.user, accessToken: stored.accessToken } : null,
      );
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
      accessToken,
      isAuthenticated: user !== null,
      isAdmin: isAdmin(user),
      isLoading,
      signIn,
      completeTotpSignIn,
      logout,
    }),
    [user, accessToken, isLoading, signIn, completeTotpSignIn, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
