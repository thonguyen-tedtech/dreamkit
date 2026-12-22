import Image from "next/image";
import Link from "next/link";
import { Container } from "@dreamkit/shared/components/ui/container";
import { ArrowRightIcon } from "@/components/ui/icons";

interface FooterLink {
  readonly label: string;
  readonly href: string;
}

interface FooterColumn {
  readonly title: string;
  readonly links: readonly FooterLink[];
}

const FOOTER_COLUMNS: readonly FooterColumn[] = [
  {
    title: "Khám phá",
    links: [
      { label: "Trang chủ", href: "/" },
      { label: "Cửa hàng", href: "/shop" },
      { label: "Catalogue", href: "/catalogue" },
      { label: "FAQs", href: "/faqs" },
    ],
  },
  {
    title: "Hỗ trợ",
    links: [
      { label: "Tra cứu đơn hàng", href: "/track-order" },
      { label: "Hướng dẫn đặt hàng", href: "/faqs" },
      { label: "Chính sách đổi trả", href: "/faqs" },
    ],
  },
  {
    title: "Kết nối",
    links: [
      { label: "Fanpage", href: "https://www.facebook.com/dreamkitvn" },
      { label: "Zalo", href: "https://zalo.me/0934907570" },
      { label: "Hotline", href: "tel:0934907570" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-10 pb-6">
      <Container>
        <div className="overflow-hidden rounded-panel bg-forest-deep text-accent-foreground shadow-float">
          <div className="grid gap-12 px-6 py-14 sm:px-10 md:grid-cols-[1.5fr_repeat(3,1fr)] lg:px-14">
            <div className="flex flex-col gap-5">
              <Image
                src="/images/logo.png"
                alt="Dreamkit"
                width={100}
                height={60}
                className="h-12 w-auto self-start brightness-0 invert"
              />
              <p className="max-w-xs text-sm leading-relaxed text-accent-foreground/70">
                Thiết kế &amp; sản xuất áo đấu bóng đá riêng cho từng đội bóng. Tự hào
                là sản phẩm được tạo ra tại Việt Nam.
              </p>
              <Link href="/#custom" className="btn-gold h-11 w-fit px-5 text-xs">
                Thiết kế ngay
                <ArrowRightIcon />
              </Link>
            </div>

            {FOOTER_COLUMNS.map((column) => (
              <nav key={column.title} aria-label={column.title} className="flex flex-col gap-4">
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">
                  {column.title}
                </h2>
                <ul className="flex flex-col gap-2.5">
                  {column.links.map((link) => {
                    const isExternal = link.href.startsWith("http");
                    return (
                      <li key={link.label}>
                        <a
                          href={link.href}
                          target={isExternal ? "_blank" : undefined}
                          rel={isExternal ? "noopener noreferrer" : undefined}
                          className="text-sm text-accent-foreground/70 transition-colors hover:text-white"
                        >
                          {link.label}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            ))}
          </div>

          <div className="border-t border-white/10">
            <div className="flex flex-col items-center justify-between gap-2 px-6 py-5 text-xs text-accent-foreground/55 sm:flex-row sm:px-10 lg:px-14">
              <p>© {new Date().getFullYear()} — Dreamkit. Mọi quyền được bảo lưu.</p>
              <p>Thiết kế &amp; sản xuất tại Việt Nam</p>
            </div>
          </div>
        </div>
      </Container>
    </footer>
  );
}
