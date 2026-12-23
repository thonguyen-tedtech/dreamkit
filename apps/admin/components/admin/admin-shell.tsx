"use client";

import Image from "next/image";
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
  const { user, logout } = useAuth();

  async function handleLogout() {
    // Stop pushes to this device once nobody is signed in on it. Done before
    // logout, while the session cookie still authorises the API call.
    await disablePush().catch(() => undefined);
    logout();
    router.replace("/login/");
  }

  return (
    <AdminGuard>
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-50">
          {/* Frosted strip behind the floating bar, as on the storefront. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 -bottom-6 -z-10 bg-background/75 backdrop-blur-md [mask-image:linear-gradient(to_bottom,black_70%,transparent)]"
          />
          <Container className="max-w-full pt-3 pb-1">
            <div className="flex h-16 items-center justify-between gap-4 rounded-panel bg-forest px-4 text-accent-foreground shadow-float ring-1 ring-white/5 sm:px-6">
              <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="Dreamkit Admin — Tổng quan">
                <Image
                  src="/images/logo.png"
                  alt="Dreamkit"
                  width={140}
                  height={84}
                  priority
                  className="h-9 w-auto brightness-0 invert"
                />
                <span className="rounded-full bg-gold px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-gold-foreground">
                  Admin
                </span>
              </Link>

              <div className="flex items-center gap-2 sm:gap-3">
                <Link
                  href={webUrl("/")}
                  className="hidden text-[0.78rem] font-medium uppercase tracking-[0.1em] text-accent-foreground/70 transition-colors hover:text-white md:inline"
                >
                  Về cửa hàng
                </Link>
                {user ? (
                  <span className="hidden max-w-48 truncate text-xs text-accent-foreground/60 lg:inline">
                    {user.email}
                  </span>
                ) : null}
                <PushNotificationToggle />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="h-10 whitespace-nowrap rounded-xl border border-white/10 bg-white/5 px-3 text-xs sm:px-4 font-medium uppercase tracking-[0.1em] text-accent-foreground transition-colors hover:cursor-pointer hover:bg-white/10 hover:text-white"
                >
                  Đăng xuất
                </button>
              </div>
            </div>
          </Container>
        </header>

        <Container className="max-w-full grid grid-cols-[minmax(0,1fr)] gap-6 py-6 lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-10 lg:py-10">
          <aside className="h-fit lg:sticky lg:top-28">
            <AdminNav />
          </aside>
          <main className="min-w-0">{children}</main>
        </Container>
      </div>
    </AdminGuard>
  );
}
