import {
  deletePushSubscriptionApi,
  fetchVapidPublicKey,
  savePushSubscriptionApi,
  urlBase64ToUint8Array,
  type PushSubscriptionInput,
} from "@dreamkit/shared/lib/notifications-api";

export type PushState = "unsupported" | "needs-install" | "denied" | "off" | "on";

const SW_URL = "/sw.js";

export function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isSupported(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  return existing ?? navigator.serviceWorker.register(SW_URL, { scope: "/", updateViaCache: "none" });
}

/** Current push state of this browser, registering the service worker if needed. */
export async function getPushState(): Promise<PushState> {
  if (!isSupported()) {
    // iOS only exposes Web Push to apps added to the Home Screen.
    return isIos() && !isStandalone() ? "needs-install" : "unsupported";
  }
  if (Notification.permission === "denied") {
    return "denied";
  }
  const subscription = await (await registration()).pushManager.getSubscription();
  return subscription && Notification.permission === "granted" ? "on" : "off";
}

/** Asks for permission, subscribes this browser and registers it with the API. */
export async function enablePush(accessToken: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return { ok: false, message: "Bạn cần cho phép thông báo trong trình duyệt." };
  }

  const key = await fetchVapidPublicKey(accessToken);
  if (!key.ok) {
    return { ok: false, message: key.message };
  }

  const reg = await registration();
  await navigator.serviceWorker.ready;
  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key.data),
    });
  }

  const saved = await savePushSubscriptionApi(
    accessToken,
    subscription.toJSON() as unknown as PushSubscriptionInput,
  );
  return saved.ok ? { ok: true } : { ok: false, message: saved.message };
}

/** Unsubscribes this browser and forgets it on the API (best effort). */
export async function disablePush(accessToken: string | null): Promise<void> {
  if (!isSupported()) {
    return;
  }
  const reg = await navigator.serviceWorker.getRegistration("/");
  const subscription = await reg?.pushManager.getSubscription();
  if (!subscription) {
    return;
  }
  if (accessToken) {
    await deletePushSubscriptionApi(accessToken, subscription.endpoint);
  }
  await subscription.unsubscribe();
}
