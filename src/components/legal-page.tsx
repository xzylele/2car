import Link from "next/link";

export type LegalSection = { id: string; title: string; body: React.ReactNode };

/** Shared layout for the policy pages: title, last update, table of contents and numbered sections. */
export function LegalPage({
  eyebrow,
  title,
  updated,
  intro,
  sections,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="text-sm font-semibold text-ac2 dark:text-ac">{eyebrow}</p>
      <h1 className="mt-1 font-display text-3xl font-bold text-tx">{title}</h1>
      <p className="mt-2 text-sm text-mu">ปรับปรุงล่าสุด {updated}</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <nav aria-label="หัวข้อ" className="lg:sticky lg:top-24 lg:h-fit">
          <ol className="space-y-1 rounded-3xl border border-ln bg-card p-4 text-sm">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="flex gap-2 rounded-xl px-2 py-1.5 text-mu transition-colors hover:bg-sf hover:text-tx">
                  <span className="w-5 shrink-0 text-right">{i + 1}.</span>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="min-w-0 rounded-3xl border border-ln bg-card p-6 sm:p-8">
          <div className="legal text-[15px] leading-7 text-tx">{intro}</div>
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="mt-8 scroll-mt-24 border-t border-ln pt-6">
              <h2 className="font-display text-xl font-bold text-tx">
                {i + 1}. {s.title}
              </h2>
              <div className="legal mt-3 text-[15px] leading-7 text-tx">{s.body}</div>
            </section>
          ))}
          <p className="mt-10 rounded-2xl bg-sf p-4 text-sm text-mu">
            มีคำถามเกี่ยวกับเอกสารนี้?{" "}
            <Link href="/contact" className="font-semibold text-ac2 hover:underline dark:text-ac">
              ติดต่อทีมงาน 2car
            </Link>
          </p>
        </article>
      </div>
    </div>
  );
}
