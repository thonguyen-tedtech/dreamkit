"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { Spinner } from "@dreamkit/shared/components/ui/spinner";
import { webUrl } from "@dreamkit/shared/lib/app-urls";
import { safeNextPath } from "@/lib/safe-next-path";
import { useAuth } from "./auth-context";
import { LoginForm } from "./login-form";

/** Full-page admin sign-in. Redirects to `?next=` (or the dashboard) once signed in. */
export function LoginView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const { isAdmin, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && isAdmin) {
      router.replace(nextPath);
    }
  }, [isAdmin, isLoading, nextPath, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-6 py-16">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="font-display text-3xl font-semibold text-foreground">Dreamkit Admin</p>
          <p className="mt-2 text-sm text-muted">Đăng nhập bằng tài khoản quản trị.</p>
        </div>

        <div className="rounded-card border border-border bg-background p-8 shadow-sm">
          {isLoading || isAdmin ? (
            <div className="flex justify-center py-10" aria-label="Đang tải">
              <Spinner className="size-6" />
            </div>
          ) : (
            <LoginForm onSuccess={() => router.replace(nextPath)} />
          )}
        </div>

        <p className="mt-6 text-center">
          <Link
            href={webUrl("/")}
            className="text-xs font-medium uppercase tracking-label text-muted underline-offset-4 hover:text-foreground hover:underline"
          >
            Về cửa hàng
          </Link>
        </p>
      </div>
    </main>
  );
}
