import type { ReactNode } from "react";

// Shared top band for the section pages (/cars, /brands, /loan, /sell ...).
export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden border-b border-ln bg-sf">
      <div
        aria-hidden
        className="absolute -right-24 -top-24 size-72 rounded-full bg-ac opacity-15 blur-3xl"
      />
      <div className="fade-up relative mx-auto max-w-6xl px-4 py-10 sm:py-12">
        {eyebrow && (
          <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-card px-3 py-1 text-xs font-semibold text-ac2 ring-1 ring-ln">
            <span className="size-1.5 rounded-full bg-ac" />
            {eyebrow}
          </p>
        )}
        <h1 className="text-3xl font-bold leading-tight text-tx sm:text-4xl">{title}</h1>
        {children && <div className="mt-2 max-w-2xl text-mu">{children}</div>}
      </div>
    </section>
  );
}
