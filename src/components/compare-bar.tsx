"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { compareList } from "@/lib/local-list";

// Floating tray that appears once a car is picked for comparison.
export function CompareBar() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}

function Bar() {
  const list = compareList.use();
  const pathname = usePathname();
  if (list.length === 0 || pathname.startsWith("/compare")) return null;
  // Car pages have a sticky contact bar on mobile; sit above it.
  const onCarPage = /^\/cars\/[^/]+$/.test(pathname);

  return (
    <div
      className={`fade-up fixed inset-x-0 z-40 flex justify-center px-3 ${onCarPage ? "bottom-24 lg:bottom-5" : "bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-5"}`}
    >
      <div className="flex max-w-full items-center gap-2 rounded-full border border-ln bg-card/95 p-1.5 pl-2 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.45)] backdrop-blur-md">
        <ul className="flex items-center gap-1">
          {list.map((c) => (
            <li key={c.id} className="group relative">
              <span className="block size-11 overflow-hidden rounded-full bg-sf ring-2 ring-card" title={c.title}>
                {c.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image} alt="" className="size-full object-cover" />
                )}
              </span>
              <button
                type="button"
                onClick={() => compareList.remove(c.id)}
                aria-label={`เอา ${c.title} ออก`}
                className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-inv text-[10px] font-bold text-invtx"
              >
                ✕
              </button>
            </li>
          ))}
          {Array.from({ length: compareList.max - list.length }, (_, i) => (
            <li key={`empty-${i}`} aria-hidden className="hidden size-11 rounded-full border-2 border-dashed border-ln sm:block" />
          ))}
        </ul>
        <button
          type="button"
          onClick={compareList.clear}
          className="hidden rounded-full px-3 py-2 text-sm text-mu hover:text-tx sm:block"
        >
          ล้าง
        </button>
        <Link
          href={`/compare?ids=${list.map((c) => c.id).join(",")}`}
          aria-disabled={list.length < 2}
          className={`btn whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-semibold ${
            list.length < 2 ? "pointer-events-none bg-sf text-mu" : "bg-ac text-on"
          }`}
        >
          {list.length < 2 ? "เลือกอีก 1 คัน" : `เปรียบเทียบ ${list.length} คัน`}
        </Link>
      </div>
    </div>
  );
}
