"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

export type Tab = { href: string; label: string; exact?: boolean };

// Pill tabs for a section; the active one is filled orange once the path is known.
export function TabNav({ tabs, label }: { tabs: Tab[]; label: string }) {
  return (
    <Suspense fallback={<Tabs tabs={tabs} label={label} pathname="" />}>
      <ActiveTabs tabs={tabs} label={label} />
    </Suspense>
  );
}

function ActiveTabs(props: { tabs: Tab[]; label: string }) {
  return <Tabs {...props} pathname={usePathname()} />;
}

function Tabs({ tabs, label, pathname }: { tabs: Tab[]; label: string; pathname: string }) {
  const active = (t: Tab) => (t.exact ? pathname === t.href : pathname.startsWith(t.href));
  return (
    <nav className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pt-6" aria-label={label}>
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={active(t) ? "page" : undefined}
          className="chip shrink-0 rounded-full px-4 py-2 text-sm font-semibold aria-[current=page]:border-ac aria-[current=page]:bg-ac aria-[current=page]:text-on"
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
