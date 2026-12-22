import Image from "next/image";
import Link from "next/link";
import { Container } from "@dreamkit/shared/components/ui/container";
import { HERO_IMAGE } from "@dreamkit/shared/lib/products";
import { ArrowRightIcon, CompassIcon } from "@/components/ui/icons";
import { HeroProducts } from "./hero-products";

export function Hero() {
  return (
    <section className="pt-6 lg:pt-8">
      <Container>
        <div className="relative isolate overflow-hidden rounded-panel bg-forest-deep text-accent-foreground shadow-float">
          <Image
            src={HERO_IMAGE}
            alt="Bộ sưu tập áo đấu Dreamkit"
            fill
            priority
            sizes="100vw"
            className="-z-20 object-cover opacity-60"
          />
          <div
            className="absolute inset-0 -z-10 bg-gradient-to-r from-forest-deep via-forest-deep/80 to-forest-deep/20"
            aria-hidden="true"
          />

          <div className="flex min-h-[72vh] flex-col justify-center gap-10 px-5 py-12 sm:px-10 sm:py-16 lg:px-16 lg:py-20">
            <div className="flex max-w-2xl flex-col gap-7">
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-gold backdrop-blur">
                <CompassIcon size={14} />
                Bộ sưu tập 2024
                <span className="hidden sm:inline">· Thiết kế áo đấu</span>
              </span>
              <h1 className="font-display text-[2.6rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
                Áo đấu riêng, kể câu chuyện đội bóng của bạn.
              </h1>
              <p className="max-w-md text-base leading-relaxed text-accent-foreground/75 sm:text-lg">
                Dreamkit thiết kế và sản xuất từng bộ kit theo bản sắc riêng của đội —
                từ ý tưởng, phối màu đến sản phẩm hoàn thiện, tất cả tại Việt Nam.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link href="/#custom" className="btn-gold h-13 px-7 text-sm">
                  Thiết kế ngay
                  <ArrowRightIcon />
                </Link>
                <Link
                  href="/catalogue"
                  className="pill-glass h-13 px-7 text-sm font-semibold uppercase tracking-[0.12em] transition-colors hover:bg-forest-soft/80"
                >
                  Xem catalogue
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-12 gap-y-6 border-t border-white/10 pt-8">
              <Stat value="120+" label="Đội bóng đồng hành" />
              <Stat value="100%" label="Made in Vietnam" />
              <Stat value="7 ngày" label="Giao mẫu thiết kế" />
              <HeroProducts />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="font-display text-3xl font-semibold text-gold">{value}</p>
      <p className="text-xs uppercase tracking-[0.12em] text-accent-foreground/60">{label}</p>
    </div>
  );
}
