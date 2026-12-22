import Image from "next/image";
import { Container } from "@dreamkit/shared/components/ui/container";
import { SectionHeading } from "@dreamkit/shared/components/ui/section-heading";
import { TESTIMONIALS } from "@dreamkit/shared/lib/products";

export function Testimonials() {
  return (
    <section id="feedback" className="scroll-mt-32 py-20 lg:py-28">
      <Container className="flex flex-col gap-12">
        <SectionHeading
          eyebrow="Feedback khách hàng"
          title="Niềm tin từ các đội bóng"
          description="Hơn một trăm câu lạc bộ trên khắp Việt Nam đã đồng hành cùng Dreamkit."
          align="center"
        />
        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {TESTIMONIALS.map((testimonial) => (
            <li
              key={testimonial.id}
              className="flex flex-col overflow-hidden rounded-panel border border-border bg-background shadow-card"
            >
              <div className="relative aspect-[3/2] overflow-hidden">
                <Image
                  src={testimonial.image}
                  alt={testimonial.club}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col gap-4 p-8">
                <p className="font-display text-lg leading-relaxed text-foreground">
                  &ldquo;{testimonial.quote}&rdquo;
                </p>
                <p className="mt-auto border-t border-border pt-4 text-xs font-semibold uppercase tracking-[0.12em] text-forest-soft">
                  {testimonial.club}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
