import { apiFetch } from "./api-client";

/** Mirrors the API's limits in apps/api/src/uploads/upload.constants.ts. */
export const ALLOWED_UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export type UploadImageResult =
  | { readonly ok: true; readonly url: string; readonly key: string }
  | { readonly ok: false; readonly status: number; readonly message: string };

/** Checks a file before upload; returns a Vietnamese error message or null. */
export function validateImageFile(file: File): string | null {
  if (!(ALLOWED_UPLOAD_TYPES as readonly string[]).includes(file.type)) {
    return "Chỉ hỗ trợ ảnh JPG, PNG, WEBP hoặc GIF.";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return "Ảnh vượt quá 5MB.";
  }
  return null;
}

/**
 * Uploads a product image (admin only). The API resizes it, re-encodes to
 * WebP, stores it in Cloudflare R2 and returns its public URL.
 */
export async function uploadImageApi(file: File): Promise<UploadImageResult> {
  const invalid = validateImageFile(file);
  if (invalid) {
    return { ok: false, status: 0, message: invalid };
  }

  const body = new FormData();
  body.append("file", file);

  const result = await apiFetch<{ key: string; url: string }>("/api/uploads/image", {
    method: "POST",
    body,
  });

  if (!result.ok) {
    if (result.status === 401) {
      return {
        ok: false,
        status: 401,
        message: "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại rồi thử tải ảnh.",
      };
    }
    return result;
  }
  return { ok: true, url: result.data.url, key: result.data.key };
}
