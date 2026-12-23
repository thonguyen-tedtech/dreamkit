"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@dreamkit/shared/components/ui/button";
import { Spinner } from "@dreamkit/shared/components/ui/spinner";
import { resetTotpApi } from "@dreamkit/shared/lib/totp-api";

type State =
  | { readonly kind: "confirm" }
  | { readonly kind: "done"; readonly email: string }
  | { readonly kind: "error"; readonly message: string };

/**
 * Landing page of the emailed reset link. Needs a click to act, so link
 * scanners in mail clients can't use the one-time token.
 */
export function ResetOtpView() {
  const token = useSearchParams().get("token") ?? "";
  const [state, setState] = useState<State>(
    token ? { kind: "confirm" } : { kind: "error", message: "Link đặt lại không hợp lệ." },
  );
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    const result = await resetTotpApi(token);
    setBusy(false);
    setState(result.ok ? { kind: "done", email: result.data.email } : { kind: "error", message: result.message });
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-forest-deep px-6 py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,rgb(217_184_113/0.18),transparent_70%)]"
      />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Image src="/images/logo.png" alt="Dreamkit" width={140} height={84} priority className="h-12 w-auto brightness-0 invert" />
        </div>
        <div className="rounded-panel bg-background p-8 shadow-float">
          <h1 className="font-display text-2xl text-foreground">Đặt lại xác thực hai bước</h1>

          {state.kind === "confirm" ? (
            <>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Xác thực hai bước của tài khoản sẽ bị tắt. Sau đó đăng nhập bằng mật khẩu và vào Cài đặt
                để bật lại với ứng dụng xác thực mới.
              </p>
              <Button size="lg" className="mt-6 w-full" onClick={() => void confirm()} disabled={busy}>
                {busy ? <Spinner /> : null}
                Tắt xác thực hai bước
              </Button>
            </>
          ) : null}

          {state.kind === "done" ? (
            <>
              <p role="status" className="mt-4 rounded-card border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                Đã tắt xác thực hai bước cho {state.email}.
              </p>
              <p className="mt-3 text-sm text-muted">Đăng nhập lại rồi bật lại trong Cài đặt để bảo vệ tài khoản.</p>
            </>
          ) : null}

          {state.kind === "error" ? (
            <p role="alert" className="mt-4 rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {state.message}
            </p>
          ) : null}

          {state.kind !== "confirm" ? (
            <Link
              href="/login/"
              className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-card bg-accent text-xs font-medium uppercase tracking-label text-accent-foreground hover:opacity-90"
            >
              Đến trang đăng nhập
            </Link>
          ) : null}
        </div>
      </div>
    </main>
  );
}
