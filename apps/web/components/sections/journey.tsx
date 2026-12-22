"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Container } from "@dreamkit/shared/components/ui/container";
import { SectionHeading } from "@dreamkit/shared/components/ui/section-heading";
import { JOURNEY_STORIES } from "@dreamkit/shared/lib/products";
import type { JourneyRegion, JourneyStory } from "@dreamkit/shared/lib/types";
import { cn } from "@dreamkit/shared/lib/cn";
import { ArrowLeftIcon, ArrowRightIcon, PinIcon } from "@/components/ui/icons";

type RegionFilter = "all" | JourneyRegion;

const ALL_LABEL = "Tất cả điểm dừng";

export function Journey() {
  const [region, setRegion] = useState<RegionFilter>("all");
  const trackRef = useRef<HTMLUListElement>(null);

  const regions = useMemo(
    () => [...new Set(JOURNEY_STORIES.map((story) => story.region))],
    [],
  );
  const stories = useMemo(
    () =>
      JOURNEY_STORIES.map((story, index) => ({ story, index })).filter(
        ({ story }) => region === "all" || story.region === region,
      ),
    [region],
  );

  function scrollByCard(direction: 1 | -1) {
    const track = trackRef.current;
    const card = track?.querySelector("li");
    if (!track || !card) return;
    track.scrollBy({ left: direction * (card.clientWidth + 24), behavior: "smooth" });
  }

  return (
    <section id="journey" className="scroll-mt-32 py-20 lg:py-28">
      <Container className="flex flex-col gap-12">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <SectionHeading
            className="max-w-3xl flex-1"
            eyebrow="Hành trình xuyên Việt · Dreamkit Travels"
            title="Dreamkit & hành trình xuyên Việt"
            description="Từ Tây Nguyên đến Thủ Đô, mỗi điểm dừng là một câu chuyện về tình yêu trái bóng tròn và bản sắc đội bóng phong trào."
          />

          <div className="flex shrink-0 flex-col items-start gap-5 lg:items-end">
            {/* All stops fit on desktop; arrows only drive the mobile carousel. */}
            <div className="flex gap-2 md:hidden">
              <CarouselButton label="Điểm dừng trước" onClick={() => scrollByCard(-1)}>
                <ArrowLeftIcon size={18} />
              </CarouselButton>
              <CarouselButton label="Điểm dừng tiếp theo" onClick={() => scrollByCard(1)}>
                <ArrowRightIcon size={18} />
              </CarouselButton>
            </div>
            <div role="group" aria-label="Lọc theo vùng" className="flex flex-wrap gap-2">
              <RegionChip active={region === "all"} onClick={() => setRegion("all")}>
                {ALL_LABEL}
              </RegionChip>
              {regions.map((item) => (
                <RegionChip key={item} active={region === item} onClick={() => setRegion(item)}>
                  {item}
                </RegionChip>
              ))}
            </div>
          </div>
        </div>

        <ul
          ref={trackRef}
          className="-mx-4 flex snap-x snap-mandatory items-center gap-6 overflow-x-auto px-4 py-4 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {stories.map(({ story, index }) => (
            <li
              key={story.id}
              className="w-[85%] shrink-0 snap-center sm:w-[60%] md:w-auto"
            >
              <JourneyCard story={story} index={index} />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function JourneyCard({ story, index }: { story: JourneyStory; index: number }) {
  const number = String(index + 1).padStart(2, "0");
  const tag = `${number} / ${story.region}${story.featured ? " · Đặc biệt" : ""}`;

  return (
    <article
      className={cn(
        "group relative isolate flex aspect-[4/5] flex-col justify-between overflow-hidden rounded-panel bg-forest-deep p-5 text-accent-foreground shadow-card ring-1 ring-black/5 transition-transform duration-500 sm:p-6",
        story.featured ? "md:scale-[1.04] md:shadow-float" : "md:hover:-translate-y-1",
      )}
    >
      <Image
        src={story.image}
        alt={story.title}
        fill
        sizes="(max-width: 768px) 85vw, 33vw"
        className="-z-20 object-cover transition-transform duration-700 group-hover:scale-105"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-t from-forest-deep from-20% via-forest-deep/80 via-45% to-transparent to-70%"
      />

      <div className="flex items-start justify-between gap-2 whitespace-nowrap text-[0.66rem] font-semibold uppercase tracking-[0.06em]">
        <span className={cn("min-w-0 px-3 py-1.5", story.featured ? "pill-glass" : "pill-light")}>
          <PinIcon size={13} />
          <span className="truncate">
            {story.location} · {story.province}
          </span>
        </span>
        <span className="pill-glass shrink-0 px-3 py-1.5">{tag}</span>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="font-display text-2xl font-semibold leading-tight sm:text-[1.75rem]">
          {story.title}
        </h3>
        <p className="text-sm leading-relaxed text-accent-foreground/80">{story.excerpt}</p>
        <a
          href="#"
          className={cn(
            "mt-2 w-fit px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em]",
            story.featured ? "btn-gold" : "pill-glass transition-colors hover:bg-forest-soft/80",
          )}
        >
          Xem thêm
          <ArrowRightIcon size={14} />
        </a>
      </div>
    </article>
  );
}

function CarouselButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-11 items-center justify-center rounded-xl border border-border bg-background text-foreground shadow-sm transition-colors hover:cursor-pointer hover:border-forest hover:bg-forest hover:text-accent-foreground"
    >
      {children}
    </button>
  );
}

function RegionChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "rounded-full border px-4 py-2 text-sm transition-colors hover:cursor-pointer",
        active
          ? "border-gold-strong/50 bg-gold/25 font-medium text-foreground"
          : "border-border bg-background text-foreground/80 hover:border-forest/40",
      )}
    >
      {children}
    </button>
  );
}
