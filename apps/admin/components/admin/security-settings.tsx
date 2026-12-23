"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import QRCode from "qrcode";
import { Button } from "@dreamkit/shared/components/ui/button";
import { Spinner } from "@dreamkit/shared/components/ui/spinner";
import { useToast } from "@dreamkit/shared/components/ui/toast-context";
import {
  disableTotpApi,
  enableTotpApi,
  getTotpStatusApi,
  startTotpSetupApi,
  type TotpSetup,
  type TotpStatus,
} from "@dreamkit/shared/lib/totp-api";
import { useAuth } from "@/components/auth/auth-context";
import { OtpInput } from "@/components/auth/otp-input";

type Mode = "idle" | "setup" | "disable";

/** Turn the authenticator-app second factor on or off for the signed-in admin. */
export function SecuritySettings() {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const [status, setStatus] = useState<TotpStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("idle");
  const [setup, setSetup] = useState<TotpSetup | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    const result = await getTotpStatusApi(accessToken);
    if (result.ok) {
      setStatus(result.data);
      setLoadError(null);
    } else {
      setLoadError(result.message);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  function reset() {
    setMode("idle");
    setSetup(null);
    setQrDataUrl(null);
    setCode("");
    setError(null);
  }

  async function beginSetup() {
    if (!accessToken) return;
    setBusy(true);
    setError(null);
    const result = await startTotpSetupApi(accessToken);
    setBusy(false);
    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }
    setSetup(result.data);
    setQrDataUrl(
      await QRCode.toDataURL(result.data.otpauthUrl, { width: 220, margin: 1, errorCorrectionLevel: "M" }),
    );
    setMode("setup");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken || code.length !== 6) return;
    setBusy(true);
    setError(null);
    const result =
      mode === "setup" ? await enableTotpApi(accessToken, code) : await disableTotpApi(accessToken, code);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      setCode("");
      return;
    }
    showToast(
      mode === "setup" ? "Đã bật xác thực hai bước." : "Đã tắt xác thực hai bước.",
      "success",
    );
    reset();
    await load();
  }

  return (
    <section className="rounded-panel border border-border bg-surface p-6 shadow-card sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <h2 className="font-display text-2xl text-foreground">Xác thực hai bước</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Khi bật, đăng nhập cần thêm mã 6 số từ ứng dụng xác thực (Google Authenticator, Authy,
            1Password…) ngoài mật khẩu.
          </p>
        </div>
        {status ? (
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              status.enabled ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-700"
            }`}
          >
            {status.enabled ? "Đang bật" : "Đang tắt"}
          </span>
        ) : null}
      </div>

      {loadError ? <p className="mt-6 text-sm text-red-600">{loadError}</p> : null}
      {!status && !loadError ? (
        <div className="mt-6">
          <Spinner className="size-5" />
        </div>
      ) : null}

      {status && mode === "idle" ? (
        <div className="mt-6 flex flex-col gap-4">
          {status.enabled && status.enabledAt ? (
            <p className="text-sm text-foreground">
              Bật từ {new Date(status.enabledAt).toLocaleString("vi-VN")}.
            </p>
          ) : null}
          {!status.available ? (
            <p className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-xs leading-relaxed text-red-800">
              Máy chủ chưa cấu hình khoá mã hoá (biến môi trường TOTP_ENCRYPTION_KEY) nên chưa thể bật xác
              thực hai bước.
            </p>
          ) : null}
          <RecoveryNote configured={status.recoveryConfigured} />
          <div>
            {status.enabled ? (
              <Button variant="outline" onClick={() => setMode("disable")}>
                Tắt xác thực hai bước
              </Button>
            ) : (
              <Button onClick={() => void beginSetup()} disabled={busy || !status.available}>
                {busy ? <Spinner /> : null}
                Bật xác thực hai bước
              </Button>
            )}
          </div>
        </div>
      ) : null}

      {mode !== "idle" ? (
        <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-6">
          {mode === "setup" && setup ? (
            <ol className="grid gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:items-start">
              <li className="flex flex-col items-center gap-3">
                {qrDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrDataUrl}
                    alt="Mã QR để thêm Dreamkit Admin vào ứng dụng xác thực"
                    width={220}
                    height={220}
                    className="rounded-card border border-border bg-white p-2"
                  />
                ) : null}
              </li>
              <li className="flex min-w-0 flex-col gap-4 text-sm text-foreground">
                <p>
                  <span className="font-medium">1.</span> Mở ứng dụng xác thực, chọn thêm tài khoản và quét
                  mã QR.
                </p>
                <div>
                  <p className="text-muted">Không quét được? Nhập khoá này thủ công:</p>
                  <code className="mt-2 block break-all rounded-card border border-border bg-background px-3 py-2 font-mono text-sm tracking-wider">
                    {setup.secret.match(/.{1,4}/g)?.join(" ")}
                  </code>
                </div>
                <p>
                  <span className="font-medium">2.</span> Nhập mã 6 số ứng dụng hiển thị để hoàn tất.
                </p>
              </li>
            </ol>
          ) : (
            <p className="text-sm text-foreground">
              Nhập mã hiện tại trong ứng dụng xác thực để tắt xác thực hai bước.
            </p>
          )}

          {error ? (
            <p role="alert" className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          ) : null}

          <OtpInput value={code} onChange={setCode} autoFocus disabled={busy} className="max-w-xs" />

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={busy || code.length !== 6}>
              {busy ? <Spinner /> : null}
              {mode === "setup" ? "Xác nhận và bật" : "Tắt xác thực hai bước"}
            </Button>
            <Button type="button" variant="ghost" onClick={reset} disabled={busy}>
              Huỷ
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}

function RecoveryNote({ configured }: { readonly configured: boolean }) {
  return configured ? (
    <p className="rounded-card border border-border bg-background px-4 py-3 text-xs leading-relaxed text-muted">
      Mất điện thoại hoặc ứng dụng xác thực? Ở bước nhập mã khi đăng nhập, chọn “Gửi link đặt lại qua
      email”: link tắt xác thực hai bước sẽ được gửi tới email quản trị đã cấu hình trên máy chủ.
    </p>
  ) : (
    <p className="rounded-card border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
      Chưa cấu hình email khôi phục (biến môi trường TOTP_RECOVERY_EMAIL). Nếu mất ứng dụng xác thực sẽ
      không thể tự đặt lại qua email.
    </p>
  );
}
