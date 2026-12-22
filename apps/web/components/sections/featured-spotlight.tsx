import Image from "next/image";
import { ArrowRightIcon } from "@/components/ui/icons";
import { Container } from "@dreamkit/shared/components/ui/container";
import { FEATURED_STORY } from "@dreamkit/shared/lib/products";

export function FeaturedSpotlight() {
  const story = FEATURED_STORY;

  return (
    <section className="py-20 lg:py-28">
      <Container>
        <div className="grid items-stretch overflow-hidden rounded-panel bg-forest text-accent-foreground shadow-float lg:grid-cols-2">
          <div className="relative min-h-[20rem] lg:min-h-[28rem]">
            <Image
              src={story.image}
              alt={`${story.club} — ${story.title}`}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>

          <div className="flex flex-col justify-center gap-6 p-10 lg:p-14">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">
              {story.club}
            </span>
            <h2 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">
              {story.title}
            </h2>
            <p className="text-base leading-relaxed text-accent-foreground/75">{story.body}</p>

            <div className="flex items-center gap-6 border-t border-white/10 pt-6">
              {story.palette.map((swatch) => (
                <div key={swatch.label} className="flex items-center gap-3">
                  <span
                    className="size-8 rounded-full border border-white/20"
                    style={{ backgroundColor: swatch.hex }}
                    aria-hidden="true"
                  />
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold uppercase tracking-label text-accent-foreground">
                      {swatch.label}
                    </span>
                    <span className="text-xs text-accent-foreground/60">{swatch.hex}</span>
                  </div>
                </div>
              ))}
            </div>

            <a href="#" className="btn-gold mt-2 h-12 w-fit px-6 text-xs">
              Xem câu chuyện
              <ArrowRightIcon />
            </a>
          </div>
        </div>
      </Container>
    </section>
  );
}
