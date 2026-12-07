"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { NAV_ITEMS } from "@/lib/nav";

// Each section of the site is its own page; the current one is underlined in orange.
// The links prerender without a highlight; the highlight streams in once the path is known.
export function MainNav({ mobile = false }: { mobile?: boolean }) {
  return (
    <Suspense fallback={<NavLinks mobile={mobile} pathname="" />}>
      <ActiveNav mobile={mobile} />
    </Suspense>
  );
}

function ActiveNav({ mobile }: { mobile: boolean }) {
  return <NavLinks mobile={mobile} pathname={usePathname()} />;
}

function NavLinks({ mobile, pathname }: { mobile: boolean; pathname: string }) {
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  if (mobile) {
    return (
      <nav className="flex gap-1 overflow-x-auto px-4 pb-2 text-sm lg:hidden" aria-label="เมนูหลัก">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item.href) ? "page" : undefined}
            className="chip shrink-0 rounded-full px-3.5 py-1.5 font-medium aria-[current=page]:border-ac aria-[current=page]:bg-ac aria-[current=page]:text-on"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <nav className="hidden items-center gap-1 lg:flex" aria-label="เมนูหลัก">
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(item.href) ? "page" : undefined}
          className="group relative whitespace-nowrap rounded-full px-3 py-2 text-[15px] font-medium text-tx transition-colors hover:text-ac2 aria-[current=page]:text-ac2"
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
