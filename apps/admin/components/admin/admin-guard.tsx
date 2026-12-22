"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@dreamkit/shared/components/ui/button";
import { Container } from "@dreamkit/shared/components/ui/container";
import { Spinner } from "@dreamkit/shared/components/ui/spinner";
import { useAuth } from "@/components/auth/auth-context";

interface AdminGuardProps {
  readonly children: React.ReactNode;
}

/**
 * Client-side gate for admin pages (proxy.ts already redirects requests with
 * no session cookie). Sends signed-out visitors to /login and blocks non-admins.
 */
export function AdminGuard({ children }: AdminGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isAdmin, isLoading, logout } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(`/login/?next=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthenticated, isLoading, pathname, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center" aria-label="Đang tải">
        <Spinner className="size-6" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <Container className="flex min-h-[60vh] flex-col items-center justify-center gap-4 py-24 text-center">
        <h1 className="font-display text-3xl text-foreground">Không có quyền truy cập</h1>
        <p className="max-w-md text-sm text-muted">
          Trang quản trị chỉ dành cho tài khoản admin. Vui lòng đăng nhập bằng tài khoản khác.
        </p>
        <Button
          onClick={() => {
            logout();
            router.replace("/login/");
          }}
        >
          Đăng nhập tài khoản khác
        </Button>
      </Container>
    );
  }

  return children;
}
