"use client";

import { createContext, useContext } from "react";
import type { LoginValues } from "@dreamkit/shared/lib/auth-validation";
import type { AuthErrorCode } from "@dreamkit/shared/lib/auth-api";
import type { AuthUser } from "@dreamkit/shared/lib/types";

export type SignInResult =
  | { readonly ok: true; readonly user: AuthUser }
  /** Password accepted; an authenticator code is needed next. */
  | { readonly ok: "mfa"; readonly mfaToken: string }
  | { readonly ok: false; readonly message: string; readonly code?: AuthErrorCode | "not_admin" };

export interface AuthContextValue {
  readonly user: AuthUser | null;
  readonly accessToken: string | null;
  readonly isAuthenticated: boolean;
  readonly isAdmin: boolean;
  /** True until the stored session has been checked against the API. */
  readonly isLoading: boolean;
  /** Signs in with email/password. Only admin accounts are accepted. */
  readonly signIn: (values: LoginValues) => Promise<SignInResult>;
  /** Second step for accounts with an authenticator app. */
  readonly completeTotpSignIn: (mfaToken: string, code: string) => Promise<SignInResult>;
  readonly logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

/** Access the admin session. Must be used within `AuthProvider`. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
