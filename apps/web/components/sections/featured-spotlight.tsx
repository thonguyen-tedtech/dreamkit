import Image from "next/image";
import { Button } from "@dreamkit/shared/components/ui/button";
import { Container } from "@dreamkit/shared/components/ui/container";
import { FEATURED_STORY } from "@dreamkit/shared/lib/products";

export function FeaturedSpotlight() {
  const story = FEATURED_STORY;

  return (
    <section className="bg-background py-20 lg:py-28">
      <Container>
        <div className="grid items-stretch overflow-hidden rounded-card border border-border lg:grid-cols-2">
          <div className="relative min-h-[20rem] lg:min-h-[28rem]">
            <Image
              src={story.image}
              alt={`${story.club} — ${story.title}`}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>

          <div className="flex flex-col justify-center gap-6 bg-surface p-10 lg:p-14">
            <span className="text-xs font-medium uppercase tracking-label text-highlight">
              {story.club}
            </span>
            <h2 className="font-display text-3xl leading-tight text-foreground sm:text-4xl">
              {story.title}
            </h2>
            <p className="text-base leading-relaxed text-muted">{story.body}</p>

            <div className="flex items-center gap-6 border-t border-border pt-6">
              {story.palette.map((swatch) => (
                <div key={swatch.label} className="flex items-center gap-3">
                  <span
                    className="size-8 rounded-full border border-border"
                    style={{ backgroundColor: swatch.hex }}
                    aria-hidden="true"
                  />
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold uppercase tracking-label text-foreground">
                      {swatch.label}
                    </span>
                    <span className="text-xs text-muted">{swatch.hex}</span>
                  </div>
                </div>
              ))}
            </div>

            <Button className="mt-2 w-fit">Xem câu chuyện</Button>
          </div>
        </div>
      </Container>
    </section>
  );
}
