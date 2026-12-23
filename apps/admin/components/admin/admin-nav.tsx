"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@dreamkit/shared/lib/cn";

const ADMIN_LINKS = [
  { href: "/", label: "Tổng quan" },
  { href: "/products/", label: "Sản phẩm" },
  { href: "/orders/", label: "Đơn hàng" },
  { href: "/discount-codes/", label: "Mã giảm giá" },
  { href: "/contacts/", label: "Liên hệ" },
  { href: "/settings/", label: "Cài đặt" },
] as const;

/** Sidebar on desktop, a horizontally scrolling strip of pills on phones. */
export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Quản trị"
      className="-mx-6 overflow-x-auto px-6 [scrollbar-width:none] lg:mx-0 lg:overflow-visible lg:rounded-panel lg:border lg:border-border lg:bg-surface lg:p-3 lg:shadow-card"
    >
      <ul className="flex gap-2 lg:flex-col lg:gap-1">
        {ADMIN_LINKS.map((link) => {
          const isActive = pathname === link.href;

          return (
            <li key={link.href} className="shrink-0">
              <Link
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors lg:rounded-xl lg:py-3",
                  isActive
                    ? "bg-forest text-accent-foreground shadow-card"
                    : "border border-border bg-surface text-muted hover:bg-surface-strong hover:text-foreground lg:border-transparent lg:bg-transparent",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "hidden size-1.5 rounded-full lg:block",
                    isActive ? "bg-gold" : "bg-transparent",
                  )}
                />
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
