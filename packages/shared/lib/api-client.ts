export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

interface ApiErrorBody {
  readonly message?: string | readonly string[];
  readonly statusCode?: number;
  readonly error?: string;
}

export type ApiFetchResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly status: number; readonly message: string };

export async function parseApiError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as ApiErrorBody;
    if (Array.isArray(body.message)) {
      return body.message.join(", ");
    }
    if (typeof body.message === "string" && body.message.length > 0) {
      return body.message;
    }
  } catch {
    // Fall through to status text.
  }

  return response.statusText || "Đã xảy ra lỗi. Vui lòng thử lại.";
}

/**
 * Recursively removes `null` object properties. The PostgreSQL API returns
 * empty optional columns as `null`, while the frontend models use optional
 * (`undefined`) fields.
 */
export function dropNulls(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(dropNulls);
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, entry]) => entry !== null)
        .map(([key, entry]) => [key, dropNulls(entry)]),
    );
  }
  return value;
}

/**
 * Sent on every request. The API refuses cookie-authenticated writes without
 * it: a cross-site form can't set custom headers, so this blocks CSRF.
 */
export const CSRF_HEADER = { "X-Requested-With": "dreamkit" } as const;

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<ApiFetchResult<T>> {
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      // The session lives in an HttpOnly cookie set by the API.
      credentials: "same-origin",
      headers: {
        ...CSRF_HEADER,
        // FormData needs the browser-generated multipart boundary header.
        ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...init?.headers,
      },
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await parseApiError(response),
      };
    }

    if (response.status === 204) {
      return { ok: true, data: undefined as T };
    }

    const data = dropNulls(await response.json()) as T;
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Không thể kết nối máy chủ. Vui lòng thử lại sau.",
    };
  }
}
