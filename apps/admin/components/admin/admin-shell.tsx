"use client";

import Link from "next/link";
import { AdminGuard } from "./admin-guard";
import { AdminNav } from "./admin-nav";
import { Container } from "@dreamkit/shared/components/ui/container";
import { webUrl } from "@dreamkit/shared/lib/app-urls";

interface AdminShellProps {
  readonly children: React.ReactNode;
}

export function AdminShell({ children }: AdminShellProps) {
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
            <Link
              href={webUrl("/")}
              className="text-xs font-medium uppercase tracking-label text-foreground underline-offset-4 hover:underline"
            >
              Về cửa hàng
            </Link>
          </Container>
        </header>

        <Container className="max-w-full grid gap-10 py-10 lg:grid-cols-[220px_1fr]">
          <aside className="h-fit rounded-card border border-border bg-surface p-4">
            <AdminNav />
          </aside>
          <main>{children}</main>
        </Container>
      </div>
    </AdminGuard>
  );
}
