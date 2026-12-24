"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@dreamkit/shared/components/ui/button";
import { Spinner } from "@dreamkit/shared/components/ui/spinner";
import {
  isValid,
  validateLogin,
  type FieldErrors,
  type LoginValues,
} from "@dreamkit/shared/lib/auth-validation";
import type { AuthUser } from "@dreamkit/shared/lib/types";
import { useAuth } from "./auth-context";
import { TextField } from "./text-field";
import { TotpStep } from "./totp-step";

const EMPTY: LoginValues = { email: "", password: "" };

interface LoginFormProps {
  readonly onSuccess: (user: AuthUser) => void;
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const { signIn } = useAuth();
  const [values, setValues] = useState<LoginValues>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors<LoginValues>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mfaToken, setMfaToken] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const nextErrors = validateLogin(values);
    setErrors(nextErrors);
    if (!isValid(nextErrors)) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signIn(values);
      if (result.ok === "mfa") {
        setMfaToken(result.mfaToken);
        return;
      }
      if (!result.ok) {
        setFormError(result.message);
        return;
      }
      onSuccess(result.user);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (mfaToken) {
    return (
      <TotpStep
        mfaToken={mfaToken}
        onSuccess={onSuccess}
        onBack={() => {
          setMfaToken(null);
          setValues((current) => ({ ...current, password: "" }));
        }}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {formError ? (
        <p
          role="alert"
          className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {formError}
        </p>
      ) : null}
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        autoFocus
        value={values.email}
        error={errors.email}
        onChange={(event) => setValues((current) => ({ ...current, email: event.target.value }))}
        placeholder="name@example.com"
      />
      <TextField
        label="Mật khẩu"
        name="password"
        type="password"
        autoComplete="current-password"
        value={values.password}
        error={errors.password}
        onChange={(event) =>
          setValues((current) => ({ ...current, password: event.target.value }))
        }
        placeholder="Nhập mật khẩu"
      />

      <Button type="submit" size="lg" className="mt-1 w-full" disabled={isSubmitting}>
        {isSubmitting ? <Spinner /> : null}
        {isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
      </Button>
    </form>
  );
}
