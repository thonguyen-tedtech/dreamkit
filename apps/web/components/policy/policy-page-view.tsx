import Link from "next/link";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Container } from "@dreamkit/shared/components/ui/container";
import { MailIcon, PhoneIcon } from "@/components/ui/icons";
import { COMPANY, formatPhone } from "@/lib/company";
import { POLICY_PAGES, type PolicyPage, type PolicySection } from "@/lib/policies";
import { cn } from "@dreamkit/shared/lib/cn";

/** Shared layout for the ordering guide and policy pages. */
export function PolicyPageView({ page }: { page: PolicyPage }) {
  return (
    <>
      <SiteHeader />
      <main>
        <Container className="py-10">
          <nav aria-label="Breadcrumb" className="text-xs uppercase tracking-label text-muted">
            <ol className="flex items-center gap-2">
              <li>
                <Link href="/" className="hover:text-foreground">
                  Trang chủ
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li className="text-foreground">{page.title}</li>
            </ol>
          </nav>

          <h1 className="mt-6 font-display text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            {page.title}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">{page.description}</p>
          <p className="mt-2 text-xs text-muted">Cập nhật lần cuối: {page.updatedAt}</p>
        </Container>

        <Container className="grid grid-cols-[minmax(0,1fr)] gap-10 pb-24 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-14">
          <aside className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-32 lg:self-start">
            <nav aria-label="Hỗ trợ khách hàng">
              <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
                {POLICY_PAGES.map((entry) => {
                  const active = entry.slug === page.slug;
                  return (
                    <li key={entry.slug} className="shrink-0">
                      <Link
                        href={`/${entry.slug}`}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "block whitespace-nowrap rounded-full border px-4 py-2 text-sm transition-colors lg:rounded-card",
                          active
                            ? "border-forest bg-forest text-accent-foreground"
                            : "border-border text-muted hover:border-forest/40 hover:text-foreground",
                        )}
                      >
                        {entry.navLabel}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="hidden flex-col gap-3 rounded-panel bg-forest-deep p-5 text-sm text-accent-foreground lg:flex">
              <p className="font-display text-lg font-semibold">Cần hỗ trợ?</p>
              <a href={`tel:${COMPANY.phone}`} className="flex items-center gap-2 hover:text-gold">
                <PhoneIcon className="text-gold" />
                {formatPhone(COMPANY.phone)}
              </a>
              {COMPANY.email ? (
                <a href={`mailto:${COMPANY.email}`} className="flex items-center gap-2 break-all hover:text-gold">
                  <MailIcon className="shrink-0 text-gold" />
                  {COMPANY.email}
                </a>
              ) : null}
            </div>
          </aside>

          <article className="flex max-w-3xl flex-col gap-10">
            {page.sections.map((section) => (
              <Section key={section.heading} section={section} />
            ))}
          </article>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}

function Section({ section }: { section: PolicySection }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-2xl font-semibold text-foreground">{section.heading}</h2>
      {section.paragraphs?.map((paragraph) => (
        <p key={paragraph} className="leading-relaxed text-muted">
          {paragraph}
        </p>
      ))}
      {section.items ? (
        <ul className="flex flex-col gap-2.5">
          {section.items.map((item) => (
            <li key={item} className="flex gap-3 leading-relaxed text-muted">
              <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-highlight" />
              {item}
            </li>
          ))}
        </ul>
      ) : null}
      {section.steps ? (
        <ol className="flex flex-col gap-3">
          {section.steps.map((step, index) => (
            <li
              key={step.title}
              className="flex gap-4 rounded-card border border-border bg-background p-4 shadow-card sm:p-5"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold font-display font-semibold text-gold-foreground">
                {index + 1}
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="font-semibold text-foreground">{step.title}</h3>
                <p className="text-sm leading-relaxed text-muted">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
