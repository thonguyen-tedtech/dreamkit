"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Container } from "@dreamkit/shared/components/ui/container";
import { useCart } from "@/components/cart/cart-context";
import { cn } from "@dreamkit/shared/lib/cn";
import { ArrowRightIcon } from "@/components/ui/icons";

interface NavLink {
  readonly label: string;
  readonly href: string;
}

const NAV_LINKS: readonly NavLink[] = [
  { label: "Trang chủ", href: "/" },
  { label: "Cửa hàng", href: "/shop" },
  { label: "Catalogue", href: "/catalogue" },
  { label: "Tra cứu đơn hàng", href: "/track-order" },
  { label: "Về chúng tôi", href: "/#journey" },
];

const DESIGN_CTA_HREF = "/#custom";

function isActiveLink(pathname: string, href: string): boolean {
  if (href.includes("#")) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { count } = useCart();
  const pathname = usePathname();

  return (
    <header id="home" className="sticky top-0 z-50">
      <p className="border-b border-border/70 bg-background/90 py-2 text-center text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-foreground backdrop-blur">
        <span className="hidden sm:inline">Thiết kế &amp; sản xuất tại Việt Nam · </span>
        Ưu đãi cho đội từ 5 bộ
      </p>

      <div className="relative">
        {/* Frosted strip behind the floating navbar so scrolled content
            doesn't show through the gap around it; fades out at the bottom. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -bottom-6 -z-10 bg-background/75 backdrop-blur-md [mask-image:linear-gradient(to_bottom,black_70%,transparent)]"
        />
      <Container className="pt-3 pb-1">
        <div className="rounded-panel bg-forest text-accent-foreground shadow-float ring-1 ring-white/5">
          <div className="flex h-16 items-center justify-between gap-6 px-4 sm:px-6 lg:h-[4.5rem]">
            <Link href="/" className="flex shrink-0 items-center" aria-label="Dreamkit — Trang chủ">
              <Image
                src="/images/logo.png"
                alt="Dreamkit"
                width={140}
                height={84}
                priority
                className="h-9 w-auto brightness-0 invert lg:h-11"
              />
            </Link>

            <nav aria-label="Điều hướng chính" className="hidden lg:block">
              <ul className="flex items-center gap-8">
                {NAV_LINKS.map((link) => {
                  const isActive = isActiveLink(pathname, link.href);
                  return (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "relative py-6 text-[0.78rem] font-medium uppercase tracking-[0.1em] transition-colors hover:text-white",
                          isActive ? "text-white" : "text-accent-foreground/70",
                        )}
                      >
                        {link.label}
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute inset-x-0 bottom-3 h-0.5 origin-left scale-x-0 rounded-full bg-accent-foreground transition-transform duration-300 ease-out",
                            isActive && "scale-x-100",
                          )}
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="flex items-center gap-3">
              <Link
                href="/cart"
                aria-label={count > 0 ? `Giỏ hàng, ${count} sản phẩm` : "Giỏ hàng"}
                className="relative flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-accent-foreground/85 transition-colors hover:bg-white/10 hover:text-white"
              >
                <CartIcon />
                {count > 0 ? (
                  <span className="absolute -right-1.5 -top-1.5 flex min-w-[1.1rem] items-center justify-center rounded-full bg-gold px-1 text-[0.625rem] font-bold leading-[1.1rem] text-gold-foreground ring-2 ring-forest">
                    {count}
                  </span>
                ) : null}
              </Link>

              <Link
                href={DESIGN_CTA_HREF}
                className="btn-gold hidden h-11 px-5 text-xs sm:inline-flex"
              >
                Thiết kế ngay
                <ArrowRightIcon />
              </Link>

              <button
                type="button"
                aria-label={isMenuOpen ? "Đóng menu" : "Mở menu"}
                aria-expanded={isMenuOpen}
                aria-controls="mobile-nav"
                onClick={() => setIsMenuOpen((open) => !open)}
                className="flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-accent-foreground hover:cursor-pointer lg:hidden"
              >
                {isMenuOpen ? <CloseIcon /> : <MenuIcon />}
              </button>
            </div>
          </div>

          <nav
            id="mobile-nav"
            aria-label="Điều hướng di động"
            className={cn(
              "overflow-hidden transition-[max-height] duration-300 ease-out lg:hidden",
              isMenuOpen ? "max-h-[28rem]" : "max-h-0",
            )}
          >
            <ul className="flex flex-col gap-1 border-t border-white/10 px-4 py-3 sm:px-6">
              {NAV_LINKS.map((link) => {
                const isActive = isActiveLink(pathname, link.href);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={() => setIsMenuOpen(false)}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "block rounded-xl px-3 py-2.5 text-sm font-medium uppercase tracking-[0.1em] transition-colors hover:bg-white/5",
                        isActive ? "bg-white/10 text-white" : "text-accent-foreground/75",
                      )}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
              <li className="pt-2 sm:hidden">
                <Link
                  href={DESIGN_CTA_HREF}
                  onClick={() => setIsMenuOpen(false)}
                  className="btn-gold h-11 w-full text-xs"
                >
                  Thiết kế ngay
                  <ArrowRightIcon />
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </Container>
      </div>
    </header>
  );
}

function CartIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9.5" cy="19.5" r="1.3" fill="currentColor" />
      <circle cx="17" cy="19.5" r="1.3" fill="currentColor" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
