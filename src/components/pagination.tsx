import Link from "next/link";

/**
 * Page numbers around the current page, the first and last page, and "…" for gaps:
 * 1 … 5 [6] 7 … 20. Short lists show every page.
 */
export function pageItems(page: number, last: number, siblings = 1): (number | "gap")[] {
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  // Always the same number of slots, so the bar doesn't jump around; "…" never hides just one page.
  const slots = siblings * 2 + 5;
  if (last <= slots) return range(1, last);
  const edge = siblings * 2 + 3;
  if (page <= siblings + 3) return [...range(1, edge), "gap", last];
  if (page >= last - siblings - 2) return [1, "gap", ...range(last - edge + 1, last)];
  return [1, "gap", ...range(page - siblings, page + siblings), "gap", last];
}

const cell =
  "flex h-10 min-w-10 items-center justify-center rounded-xl border-[1.5px] px-2 text-sm font-semibold transition-colors";

export function Pagination({ page, lastPage, href }: { page: number; lastPage: number; href: (p: number) => string }) {
  if (lastPage <= 1) return null;
  const arrow = (to: number, label: string, children: React.ReactNode) =>
    to < 1 || to > lastPage ? (
      <span aria-hidden className={`${cell} border-transparent text-mu/40`}>
        {children}
      </span>
    ) : (
      <Link href={href(to)} aria-label={label} rel={to < page ? "prev" : "next"} className={`${cell} border-ln bg-card text-tx hover:border-ac`}>
        {children}
      </Link>
    );

  return (
    <nav aria-label="เลือกหน้า" className="mt-10 flex flex-col items-center gap-3">
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {arrow(page - 1, "หน้าก่อนหน้า", <>‹<span className="ml-1 hidden sm:inline">ก่อนหน้า</span></>)}
        {pageItems(page, lastPage).map((p, i) =>
          p === "gap" ? (
            <span key={`gap-${i}`} aria-hidden className="flex h-10 w-6 items-end justify-center pb-2 text-mu">
              …
            </span>
          ) : p === page ? (
            <span key={p} aria-current="page" className={`${cell} border-ac bg-ac text-on shadow-[0_8px_18px_-10px_rgb(255_106_19/0.9)]`}>
              {p}
            </span>
          ) : (
            <Link key={p} href={href(p)} aria-label={`หน้า ${p}`} className={`${cell} border-ln bg-card text-tx hover:border-ac hover:text-ac2 dark:hover:text-ac`}>
              {p}
            </Link>
          ),
        )}
        {arrow(page + 1, "หน้าถัดไป", <><span className="mr-1 hidden sm:inline">ถัดไป</span>›</>)}
      </div>
      <p className="text-xs text-mu">
        หน้า {page} จาก {lastPage}
      </p>
    </nav>
  );
}
