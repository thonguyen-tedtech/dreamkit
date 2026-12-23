"use client";

import Image from "next/image";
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
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-forest-deep px-6 py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,rgb(217_184_113/0.18),transparent_70%)]"
      />
      <div className="relative w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Image
            src="/images/logo.png"
            alt="Dreamkit"
            width={140}
            height={84}
            priority
            className="h-12 w-auto brightness-0 invert"
          />
          <span className="mt-4 rounded-full bg-gold px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-gold-foreground">
            Quản trị
          </span>
          <p className="mt-4 text-sm text-accent-foreground/70">Đăng nhập bằng tài khoản quản trị.</p>
        </div>

        <div className="rounded-panel bg-background p-8 shadow-float">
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
            className="text-xs font-medium uppercase tracking-label text-accent-foreground/60 underline-offset-4 hover:text-white hover:underline"
          >
            Về cửa hàng
          </Link>
        </p>
      </div>
    </main>
  );
}
