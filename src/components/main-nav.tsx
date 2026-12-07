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
    <nav className="hidden items-center gap-1 lg:flex" aria-label="เมนูหลัก">
      {NAV_ITEMS.filter((item) => item.href !== "/sell").map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(item.href) ? "page" : undefined}
          className="group relative whitespace-nowrap rounded-full px-3.5 py-2 text-[15px] font-medium text-tx transition-colors hover:bg-sf hover:text-ac2 aria-[current=page]:text-ac2 dark:hover:text-ac dark:aria-[current=page]:text-ac"
        >
          {item.label}
          <span
            aria-hidden
            className="absolute inset-x-3.5 -bottom-0.5 h-0.5 origin-left scale-x-0 rounded-full bg-ac transition-transform duration-300 group-hover:scale-x-100 group-aria-[current=page]:scale-x-100"
          />
        </Link>
      ))}
    </nav>
  );
}
