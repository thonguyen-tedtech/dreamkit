import type { LoginValues, RegisterValues } from "./auth-validation";
import { apiFetch } from "./api-client";
import type { AuthUser, UserRole } from "./types";

export { API_BASE_URL } from "./api-client";

/** User shape returned by the NestJS auth API. */
export interface ApiUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly role: "admin" | "user";
  readonly address?: string;
  readonly phone?: string;
  readonly isEmailVerified?: boolean;
}

export interface LoginApiResponse {
  readonly accessToken: string;
  readonly user: ApiUser;
}

/** Password accepted, but the account needs an authenticator code next. */
export interface LoginMfaApiResponse {
  readonly mfaRequired: true;
  readonly mfaToken: string;
}

export interface RegisterApiResponse {
  readonly message: string;
  readonly email: string;
}

export interface AuthSession {
  readonly user: AuthUser;
  readonly accessToken: string;
}

export type AuthErrorCode =
  | "invalid-credentials"
  | "email-not-verified"
  | "email-taken"
  | "network-error";

export interface AuthSuccess {
  readonly ok: true;
  readonly mfaRequired?: false;
  readonly session: AuthSession;
}

/** Second step needed: send `mfaToken` with a code to `loginTotpApi`. */
export interface AuthMfaChallenge {
  readonly ok: true;
  readonly mfaRequired: true;
  readonly mfaToken: string;
}

export interface AuthFailure {
  readonly ok: false;
  readonly code: AuthErrorCode;
  readonly message: string;
}

export type AuthResult = AuthSuccess | AuthMfaChallenge | AuthFailure;

export interface RegisterSuccess {
  readonly ok: true;
  readonly message: string;
  readonly email: string;
}

export interface RegisterFailure {
  readonly ok: false;
  readonly code: AuthErrorCode;
  readonly message: string;
}

export type RegisterResult = RegisterSuccess | RegisterFailure;

function mapApiRole(role: ApiUser["role"]): UserRole {
  return role === "admin" ? "admin" : "customer";
}

/** Maps a backend user record to the frontend auth model. */
export function mapApiUserToAuthUser(apiUser: ApiUser): AuthUser {
  return {
    id: apiUser.id,
    name: apiUser.name,
    email: apiUser.email,
    role: mapApiRole(apiUser.role),
    address: apiUser.address,
    phone: apiUser.phone,
  };
}

/** Authenticates with email/password and returns a JWT session. */
export async function loginApi(values: LoginValues): Promise<AuthResult> {
  const result = await apiFetch<LoginApiResponse | LoginMfaApiResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: values.email.trim(),
      password: values.password,
    }),
  });

  if (!result.ok) {
    if (result.status === 0) {
      return {
        ok: false,
        code: "network-error",
        message: result.message,
      };
    }

    if (result.status === 403) {
      return {
        ok: false,
        code: "email-not-verified",
        message: "Vui lòng xác minh email trước khi đăng nhập.",
      };
    }

    return {
      ok: false,
      code: "invalid-credentials",
      message: "Email hoặc mật khẩu không đúng.",
    };
  }

  if ("mfaRequired" in result.data && result.data.mfaRequired) {
    return { ok: true, mfaRequired: true, mfaToken: result.data.mfaToken };
  }

  const data = result.data as LoginApiResponse;
  return {
    ok: true,
    session: {
      user: mapApiUserToAuthUser(data.user),
      accessToken: data.accessToken,
    },
  };
}

/** Registers a new account; email verification is required before login. */
export async function registerApi(values: RegisterValues): Promise<RegisterResult> {
  const result = await apiFetch<RegisterApiResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      email: values.email.trim(),
      name: values.name.trim(),
      password: values.password,
      address: values.address.trim(),
      phone: values.phone.trim(),
    }),
  });

  if (!result.ok) {
    if (result.status === 0) {
      return {
        ok: false,
        code: "network-error",
        message: result.message,
      };
    }

    if (result.status === 409) {
      return {
        ok: false,
        code: "email-taken",
        message: "Email này đã được sử dụng.",
      };
    }

    return {
      ok: false,
      code: "network-error",
      message: result.message,
    };
  }

  return {
    ok: true,
    message: result.data.message,
    email: result.data.email,
  };
}

/** Asks the API to clear its HttpOnly session cookie. Never throws. */
export async function logoutApi(): Promise<void> {
  await apiFetch<void>("/api/auth/logout", { method: "POST" });
}

/** Loads the current user profile using a stored access token. */
export async function getMeApi(
  accessToken: string,
): Promise<{ ok: true; user: AuthUser } | { ok: false }> {
  const result = await apiFetch<ApiUser>("/api/users/me", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!result.ok) {
    return { ok: false };
  }

  return { ok: true, user: mapApiUserToAuthUser(result.data) };
}
