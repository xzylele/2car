"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const TABS = [
  { href: "/my/cars", label: "ประกาศของฉัน" },
  { href: "/my/favorites", label: "รถที่ชอบ" },
  { href: "/my/profile", label: "โปรไฟล์" },
];

// Tabs shared by the signed-in pages; the active one is filled orange.
export function MyTabs() {
  return (
    <Suspense fallback={<Tabs pathname="" />}>
      <ActiveTabs />
    </Suspense>
  );
}

function ActiveTabs() {
  return <Tabs pathname={usePathname()} />;
}

function Tabs({ pathname }: { pathname: string }) {
  return (
    <nav className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pt-6" aria-label="เมนูบัญชี">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={pathname.startsWith(t.href) ? "page" : undefined}
          className="chip shrink-0 rounded-full px-4 py-2 text-sm font-semibold aria-[current=page]:border-ac aria-[current=page]:bg-ac aria-[current=page]:text-on"
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
