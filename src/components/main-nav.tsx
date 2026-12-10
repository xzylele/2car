"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { NAV_ITEMS } from "@/lib/nav";

// Desktop nav (phones and tablets use the tab bar and menu sheet in mobile-nav.tsx).
// The links prerender without a highlight; the highlight streams in once the path is known.
export function MainNav() {
  return (
    <Suspense fallback={<NavLinks pathname="" />}>
      <ActiveNav />
    </Suspense>
  );
}

function ActiveNav() {
  return <NavLinks pathname={usePathname()} />;
}

function NavLinks({ pathname }: { pathname: string }) {
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav className="hidden items-center gap-0.5 rounded-full border border-ln bg-sf p-1 lg:flex" aria-label="เมนูหลัก">
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(item.href) ? "page" : undefined}
          className="whitespace-nowrap rounded-full px-3.5 py-1.5 text-[15px] font-medium text-tx transition-colors hover:text-ac2 aria-[current=page]:bg-card aria-[current=page]:font-semibold aria-[current=page]:text-ac2 aria-[current=page]:shadow-[0_1px_0_var(--ln),0_4px_14px_-6px_rgb(0_0_0/0.3)] dark:hover:text-ac dark:aria-[current=page]:text-ac"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
