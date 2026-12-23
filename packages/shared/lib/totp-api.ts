import { apiFetch, type ApiFetchResult } from "./api-client";
import {
  mapApiUserToAuthUser,
  type AuthSession,
  type LoginApiResponse,
} from "./auth-api";

/** Authenticator-app (TOTP) second factor for admin accounts. */

export interface TotpStatus {
  readonly enabled: boolean;
  readonly enabledAt?: string;
  /** False when the server has no TOTP_RECOVERY_EMAIL (no reset by email). */
  readonly recoveryConfigured: boolean;
  /** False when the server has no TOTP_ENCRYPTION_KEY (setup impossible). */
  readonly available: boolean;
}

export interface TotpSetup {
  readonly secret: string;
  readonly otpauthUrl: string;
}

export type TotpResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly status: number; readonly message: string };

/** The password step is only valid for 5 minutes. */
export const SIGN_IN_EXPIRED = "Phiên đăng nhập đã hết hạn. Vui lòng nhập lại mật khẩu.";

const auth = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` });

const MESSAGES: Readonly<Record<number, string>> = {
  0: "Không thể kết nối máy chủ. Vui lòng thử lại sau.",
  400: "Mã không đúng. Kiểm tra lại mã trong ứng dụng xác thực.",
  401: "Mã không đúng hoặc đã dùng. Hãy đợi mã mới trong ứng dụng.",
  429: "Nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.",
  503: "Máy chủ chưa cấu hình email khôi phục (TOTP_RECOVERY_EMAIL) hoặc không gửi được email.",
};

/** Turns API failures into Vietnamese messages for the admin UI. */
function localize<T>(
  result: ApiFetchResult<T>,
  overrides: Partial<Record<number, string>> = {},
): TotpResult<T> {
  if (result.ok) return result;
  return {
    ok: false,
    status: result.status,
    message: overrides[result.status] ?? MESSAGES[result.status] ?? result.message,
  };
}

/** Second login step: exchanges the password-step token and a code for a session. */
export async function loginTotpApi(
  mfaToken: string,
  code: string,
): Promise<TotpResult<AuthSession>> {
  const response = await apiFetch<LoginApiResponse>("/api/auth/login/totp", {
    method: "POST",
    body: JSON.stringify({ mfaToken, code: code.replace(/\s/g, "") }),
  });
  if (!response.ok && response.status === 401 && /expired|token/i.test(response.message)) {
    return { ok: false, status: 401, message: SIGN_IN_EXPIRED };
  }
  const result = localize(response);
  if (!result.ok) return result;
  return {
    ok: true,
    data: { user: mapApiUserToAuthUser(result.data.user), accessToken: result.data.accessToken },
  };
}

/** Lost authenticator: emails a reset link to the configured recovery address. */
export async function requestTotpResetApi(
  mfaToken: string,
): Promise<TotpResult<{ sentTo: string }>> {
  return localize(
    await apiFetch<{ sentTo: string }>("/api/auth/totp/recovery", {
      method: "POST",
      body: JSON.stringify({ mfaToken }),
    }),
    {
      401: SIGN_IN_EXPIRED,
      429: "Vừa gửi link đặt lại. Vui lòng đợi một phút rồi thử lại.",
    },
  );
}

/** Turns TOTP off with the token from the reset email. */
export async function resetTotpApi(token: string): Promise<TotpResult<{ email: string }>> {
  return localize(
    await apiFetch<{ email: string }>("/api/auth/totp/reset", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),
    { 400: "Link đặt lại không hợp lệ, đã dùng hoặc đã hết hạn." },
  );
}

export async function getTotpStatusApi(accessToken: string): Promise<TotpResult<TotpStatus>> {
  return localize(await apiFetch<TotpStatus>("/api/auth/totp", { headers: auth(accessToken) }));
}

export async function startTotpSetupApi(accessToken: string): Promise<TotpResult<TotpSetup>> {
  return localize(
    await apiFetch<TotpSetup>("/api/auth/totp/setup", {
      method: "POST",
      headers: auth(accessToken),
    }),
  );
}

export async function enableTotpApi(
  accessToken: string,
  code: string,
): Promise<TotpResult<void>> {
  return localize(
    await apiFetch<void>("/api/auth/totp/enable", {
      method: "POST",
      headers: auth(accessToken),
      body: JSON.stringify({ code: code.replace(/\s/g, "") }),
    }),
  );
}

export async function disableTotpApi(
  accessToken: string,
  code: string,
): Promise<TotpResult<void>> {
  return localize(
    await apiFetch<void>("/api/auth/totp/disable", {
      method: "POST",
      headers: auth(accessToken),
      body: JSON.stringify({ code: code.replace(/\s/g, "") }),
    }),
  );
}
