"use client";

import { useEffect, useRef, useState } from "react";
import { Spinner } from "@dreamkit/shared/components/ui/spinner";
import { useToast } from "@dreamkit/shared/components/ui/toast-context";
import { sendTestNotificationApi } from "@dreamkit/shared/lib/notifications-api";
import { cn } from "@dreamkit/shared/lib/cn";
import { useAuth } from "@/components/auth/auth-context";
import { disablePush, enablePush, getPushState, type PushState } from "@/lib/push";

const STATUS_TEXT: Record<PushState, string> = {
  on: "Thiết bị này sẽ nhận thông báo khi có đơn hàng hoặc liên hệ mới.",
  off: "Bật để nhận thông báo khi có đơn hàng hoặc liên hệ mới, kể cả khi đã đóng trang.",
  denied: "Trình duyệt đang chặn thông báo. Hãy cho phép trong cài đặt trang web rồi tải lại.",
  "needs-install":
    "Trên iPhone/iPad: bấm Chia sẻ → Thêm vào Màn hình chính, rồi mở Dreamkit Admin từ màn hình chính để bật thông báo.",
  unsupported: "Trình duyệt này không hỗ trợ thông báo đẩy.",
};

/** Header bell: turn push notifications on/off for this device and send a test. */
export function PushNotificationToggle() {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getPushState().then(setState, () => setState("unsupported"));
  }, []);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!panelRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch {
      showToast("Không thể cập nhật thông báo trên thiết bị này.", "error");
    } finally {
      setBusy(false);
      setState(await getPushState().catch(() => "unsupported" as const));
    }
  }

  const turnOn = () =>
    run(async () => {
      if (!accessToken) return;
      const result = await enablePush(accessToken);
      showToast(result.ok ? "Đã bật thông báo." : result.message, result.ok ? "success" : "error");
    });

  const turnOff = () =>
    run(async () => {
      await disablePush(accessToken);
      showToast("Đã tắt thông báo trên thiết bị này.", "success");
    });

  const sendTest = () =>
    run(async () => {
      if (!accessToken) return;
      const result = await sendTestNotificationApi(accessToken);
      if (!result.ok) showToast(result.message, "error");
      else if (result.data === 0) showToast("Chưa có thiết bị nào nhận được.", "error");
    });

  if (state === null) return null;

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={state === "on" ? "Thông báo đang bật" : "Cài đặt thông báo"}
        className="relative grid size-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-accent-foreground/85 transition-colors hover:cursor-pointer hover:bg-white/10 hover:text-white"
      >
        <BellIcon />
        <span
          aria-hidden="true"
          className={cn(
            "absolute right-2 top-2 size-2 rounded-full ring-2 ring-forest",
            state === "on" ? "bg-gold" : "bg-white/30",
          )}
        />
      </button>

      {open ? (
        <div className="absolute right-0 top-12 z-50 w-72 rounded-card border border-border bg-background p-4 text-foreground shadow-float">
          <p className="text-sm font-medium text-foreground">
            Thông báo {state === "on" ? "đang bật" : "đang tắt"}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">{STATUS_TEXT[state]}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            {state === "off" ? (
              <PanelButton onClick={turnOn} busy={busy} primary>
                Bật thông báo
              </PanelButton>
            ) : null}
            {state === "on" ? (
              <>
                <PanelButton onClick={sendTest} busy={busy} primary>
                  Gửi thử
                </PanelButton>
                <PanelButton onClick={turnOff} busy={busy}>
                  Tắt
                </PanelButton>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PanelButton({
  onClick,
  busy,
  primary = false,
  children,
}: {
  onClick: () => void;
  busy: boolean;
  primary?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-card px-4 text-xs font-medium uppercase tracking-label transition-opacity hover:cursor-pointer disabled:opacity-50",
        primary ? "bg-foreground text-background hover:opacity-85" : "border border-border text-foreground hover:bg-surface",
      )}
    >
      {busy ? <Spinner className="size-3" /> : null}
      {children}
    </button>
  );
}

function BellIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </svg>
  );
}
