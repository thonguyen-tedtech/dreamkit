import Image from "next/image";
import Link from "next/link";
import { Container } from "@dreamkit/shared/components/ui/container";
import {
  ArrowRightIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  ReceiptIcon,
} from "@/components/ui/icons";
import { COMPANY, formatPhone } from "@/lib/company";
import { POLICY_PAGES } from "@/lib/policies";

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
      { label: "Tra cứu đơn hàng", href: "/track-order" },
    ],
  },
  {
    title: "Hỗ trợ",
    links: [
      { label: "FAQs", href: "/faqs" },
      ...POLICY_PAGES.map((page) => ({ label: page.navLabel, href: `/${page.slug}` })),
    ],
  },
  {
    title: "Kết nối",
    links: [
      { label: "Fanpage", href: COMPANY.facebookUrl },
      { label: "Zalo", href: COMPANY.zaloUrl },
    ],
  },
];

interface ContactItem {
  readonly icon: React.ComponentType<{ size?: number; className?: string }>;
  readonly label: string;
  readonly value: string;
  readonly href?: string;
}

/** Only details that are filled in `COMPANY` are shown. */
const CONTACT_ITEMS: readonly ContactItem[] = [
  { icon: PhoneIcon, label: "Hotline", value: formatPhone(COMPANY.phone), href: `tel:${COMPANY.phone}` },
  { icon: MailIcon, label: "Email", value: COMPANY.email, href: `mailto:${COMPANY.email}` },
  { icon: ReceiptIcon, label: "MST", value: COMPANY.taxId },
  {
    icon: MapPinIcon,
    label: "Địa chỉ",
    value: COMPANY.address,
    href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(COMPANY.address)}`,
  },
].filter((item) => item.value);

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
              <address className="flex flex-col gap-2.5 text-sm not-italic text-accent-foreground/80">
                {COMPANY.legalName ? (
                  <p className="font-semibold text-accent-foreground">{COMPANY.legalName}</p>
                ) : null}
                {CONTACT_ITEMS.map(({ icon: Icon, label, value, href }) => (
                  <p key={label} className="flex items-start gap-2.5">
                    <Icon size={16} className="mt-0.5 shrink-0 text-gold" />
                    <span>
                      <span className="sr-only">{label}: </span>
                      {label === "MST" ? <span aria-hidden="true">MST: </span> : null}
                      {href ? (
                        <a
                          href={href}
                          {...(href.startsWith("http")
                            ? { target: "_blank", rel: "noopener noreferrer" }
                            : {})}
                          className="transition-colors hover:text-white"
                        >
                          {value}
                        </a>
                      ) : (
                        value
                      )}
                    </span>
                  </p>
                ))}
              </address>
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
                        {isExternal ? (
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-accent-foreground/70 transition-colors hover:text-white"
                          >
                            {link.label}
                          </a>
                        ) : (
                          <Link
                            href={link.href}
                            className="text-sm text-accent-foreground/70 transition-colors hover:text-white"
                          >
                            {link.label}
                          </Link>
                        )}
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
