"use client";

import { useId } from "react";
import { cn } from "@dreamkit/shared/lib/cn";

interface OtpInputProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly label?: string;
  readonly autoFocus?: boolean;
  readonly disabled?: boolean;
  readonly className?: string;
}

/** Single field for a 6-digit authenticator code (paste- and autofill-friendly). */
export function OtpInput({
  value,
  onChange,
  label = "Mã xác thực",
  autoFocus,
  disabled,
  className,
}: OtpInputProps) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="text-xs font-medium uppercase tracking-label text-muted">
        {label}
      </label>
      <input
        id={id}
        name="otp"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        autoFocus={autoFocus}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 6))}
        placeholder="000000"
        className="h-14 w-full rounded-card border border-border bg-background px-4 text-center font-mono text-2xl tracking-[0.5em] text-foreground outline-none placeholder:text-muted/40 focus:border-foreground disabled:opacity-60"
      />
    </div>
  );
}
