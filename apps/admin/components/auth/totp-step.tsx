"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@dreamkit/shared/components/ui/button";
import { Spinner } from "@dreamkit/shared/components/ui/spinner";
import { requestTotpResetApi } from "@dreamkit/shared/lib/totp-api";
import type { AuthUser } from "@dreamkit/shared/lib/types";
import { useAuth } from "./auth-context";
import { OtpInput } from "./otp-input";

interface TotpStepProps {
  readonly mfaToken: string;
  readonly onSuccess: (user: AuthUser) => void;
  /** Back to the password step (also used when the step token expired). */
  readonly onBack: () => void;
}

/** Second sign-in step: code from the authenticator app, or a reset link by email. */
export function TotpStep({ mfaToken, onSuccess, onBack }: TotpStepProps) {
  const { completeTotpSignIn } = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.length !== 6) {
      setError("Nhập đủ 6 chữ số trong ứng dụng xác thực.");
      return;
    }
    setError(null);
    setIsSubmitting(true);
    const result = await completeTotpSignIn(mfaToken, code);
    setIsSubmitting(false);
    if (result.ok === true) {
      onSuccess(result.user);
      return;
    }
    if (result.ok === false) {
      setError(result.message);
      setCode("");
    }
  }

  async function sendResetLink() {
    setError(null);
    setNotice(null);
    setIsSendingReset(true);
    const result = await requestTotpResetApi(mfaToken);
    setIsSendingReset(false);
    if (result.ok) {
      setNotice(
        `Đã gửi link đặt lại tới email quản trị ${result.data.sentTo}. Link hết hạn sau 30 phút.`,
      );
    } else {
      setError(result.message);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <div>
        <p className="font-display text-xl text-foreground">Xác thực hai bước</p>
        <p className="mt-1 text-sm text-muted">
          Mở ứng dụng xác thực (Google Authenticator, Authy…) và nhập mã 6 số của Dreamkit Admin.
        </p>
      </div>

      {error ? (
        <p role="alert" className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="rounded-card border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      ) : null}

      <OtpInput value={code} onChange={setCode} autoFocus disabled={isSubmitting} />

      <Button type="submit" size="lg" className="w-full" disabled={isSubmitting || code.length !== 6}>
        {isSubmitting ? <Spinner /> : null}
        Xác nhận
      </Button>

      <div className="flex flex-col items-center gap-3 border-t border-border pt-4 text-center text-xs">
        <button
          type="button"
          onClick={() => void sendResetLink()}
          disabled={isSendingReset}
          className="inline-flex items-center gap-2 font-medium text-foreground underline-offset-4 hover:cursor-pointer hover:underline disabled:opacity-50"
        >
          {isSendingReset ? <Spinner className="size-3" /> : null}
          Mất ứng dụng xác thực? Gửi link đặt lại qua email
        </button>
        <button
          type="button"
          onClick={onBack}
          className="uppercase tracking-label text-muted underline-offset-4 hover:cursor-pointer hover:text-foreground hover:underline"
        >
          Quay lại
        </button>
      </div>
    </form>
  );
}
