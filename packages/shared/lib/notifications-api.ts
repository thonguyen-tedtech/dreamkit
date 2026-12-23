import { apiFetch, type ApiFetchResult } from "./api-client";

/** Browser subscription as sent to the API (`PushSubscription.toJSON()`). */
export interface PushSubscriptionInput {
  readonly endpoint: string;
  readonly keys: { readonly p256dh: string; readonly auth: string };
}

const auth = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` });

export async function fetchVapidPublicKey(accessToken: string): Promise<ApiFetchResult<string>> {
  const result = await apiFetch<{ publicKey: string }>("/api/notifications/vapid-public-key", {
    headers: auth(accessToken),
  });
  return result.ok ? { ok: true, data: result.data.publicKey } : result;
}

export function savePushSubscriptionApi(
  accessToken: string,
  subscription: PushSubscriptionInput,
): Promise<ApiFetchResult<void>> {
  return apiFetch<void>("/api/notifications/subscriptions", {
    method: "POST",
    headers: auth(accessToken),
    body: JSON.stringify({ endpoint: subscription.endpoint, keys: subscription.keys }),
  });
}

export function deletePushSubscriptionApi(
  accessToken: string,
  endpoint: string,
): Promise<ApiFetchResult<void>> {
  return apiFetch<void>("/api/notifications/subscriptions", {
    method: "DELETE",
    headers: auth(accessToken),
    body: JSON.stringify({ endpoint }),
  });
}

export async function sendTestNotificationApi(
  accessToken: string,
): Promise<ApiFetchResult<number>> {
  const result = await apiFetch<{ delivered: number }>("/api/notifications/test", {
    method: "POST",
    headers: auth(accessToken),
  });
  return result.ok ? { ok: true, data: result.data.delivered } : result;
}

/** Converts the URL-safe base64 VAPID key to the bytes PushManager expects. */
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = `${base64}${"=".repeat((4 - (base64.length % 4)) % 4)}`
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}
