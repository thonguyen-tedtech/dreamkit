"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-context";
import { AdminGuard } from "./admin-guard";
import { AdminNav } from "./admin-nav";
import { PushNotificationToggle } from "./push-notification-toggle";
import { disablePush } from "@/lib/push";
import { Container } from "@dreamkit/shared/components/ui/container";
import { webUrl } from "@dreamkit/shared/lib/app-urls";

interface AdminShellProps {
  readonly children: React.ReactNode;
}

export function AdminShell({ children }: AdminShellProps) {
  const router = useRouter();
  const { user, logout, accessToken } = useAuth();

  function handleLogout() {
    // Stop pushes to this device once nobody is signed in on it.
    void disablePush(accessToken).catch(() => undefined);
    logout();
    router.replace("/login/");
  }

  return (
    <AdminGuard>
      <div className="min-h-screen bg-background">
        <header className="border-b border-border bg-surface">
          <Container className="max-w-full flex h-16 items-center justify-between">
            <div className="flex flex-col">
              <Link href="/" className="font-display text-2xl font-semibold">
                Dreamkit Admin
              </Link>
              <p className="text-xs text-muted">Quản lý sản phẩm và đơn hàng</p>
            </div>
            <div className="flex items-center gap-5">
              <Link
                href={webUrl("/")}
                className="hidden text-xs font-medium uppercase tracking-label text-foreground underline-offset-4 hover:underline sm:inline"
              >
                Về cửa hàng
              </Link>
              {user ? (
                <span className="hidden text-xs text-muted md:inline">{user.email}</span>
              ) : null}
              <PushNotificationToggle />
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-card border border-foreground px-4 py-2 text-xs font-medium uppercase tracking-label text-foreground transition-colors hover:cursor-pointer hover:bg-foreground hover:text-background"
              >
                Đăng xuất
              </button>
            </div>
          </Container>
        </header>

        <Container className="max-w-full grid gap-10 py-10 lg:grid-cols-[220px_1fr]">
          <aside className="h-fit rounded-card border border-border bg-surface p-4">
            <AdminNav />
          </aside>
          <main className="min-w-0">{children}</main>
        </Container>
      </div>
    </AdminGuard>
  );
}
