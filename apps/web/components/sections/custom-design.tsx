import { Container } from "@dreamkit/shared/components/ui/container";
import { SectionHeading } from "@dreamkit/shared/components/ui/section-heading";
import { ContactForm } from "./contact-form";

interface ProcessStep {
  readonly step: string;
  readonly title: string;
  readonly description: string;
}

const PROCESS_STEPS: readonly ProcessStep[] = [
  {
    step: "01",
    title: "Liên hệ trực tiếp",
    description: "Dreamkit hỗ trợ bạn ngay lập tức qua Facebook hoặc Zalo.",
  },
  {
    step: "02",
    title: "Điền yêu cầu thiết kế",
    description: "Để chúng tôi hiểu hơn về bản sắc và mong muốn của đội bạn.",
  },
  {
    step: "03",
    title: "Hồ sơ nhà thiết kế",
    description: "Người đồng hành cùng đội của bạn xuyên suốt dự án.",
  },
];

export function CustomDesign() {
  return (
    <section id="custom" className="scroll-mt-32 py-10 lg:py-14">
      <Container>
      <div className="grid gap-14 rounded-panel bg-forest px-6 py-14 text-accent-foreground shadow-float sm:px-10 lg:grid-cols-2 lg:items-center lg:px-16 lg:py-20">
        <div className="flex flex-col gap-10">
          <SectionHeading
            eyebrow="Dịch vụ thiết kế riêng"
            title="Liên hệ thiết kế riêng cho đội của bạn"
            description="Mỗi đội bóng là một câu chuyện. Hãy để chúng tôi biến câu chuyện đó thành bộ kit của riêng bạn."
            className="[&_h2]:text-accent-foreground [&_p]:text-accent-foreground/70 [&_span]:text-gold"
          />
          <ol className="flex flex-col gap-6">
            {PROCESS_STEPS.map((item) => (
              <li key={item.step} className="flex gap-5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-gold/40 font-display text-lg font-semibold text-gold">{item.step}</span>
                <div className="flex flex-col gap-1 pt-1">
                  <h3 className="text-sm font-semibold uppercase tracking-label">
                    {item.title}
                  </h3>
                  <p className="text-sm text-accent-foreground/70">{item.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <ContactForm />
      </div>
      </Container>
    </section>
  );
}
