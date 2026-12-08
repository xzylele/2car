"use client";

import { useState, type ReactNode } from "react";
import { FilterIcon } from "./icons";

// On mobile the filters collapse behind a button; on desktop they are always shown.
export function FilterPanel({ children, activeCount }: { children: ReactNode; activeCount: number }) {
  const [open, setOpen] = useState(false);

  return (
    <aside className="h-fit lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:rounded-3xl [scrollbar-width:thin]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-ln bg-card px-4 py-3 text-sm font-semibold lg:hidden"
      >
        <FilterIcon />
        ตัวกรอง
        {activeCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ac px-1.5 text-xs text-on">{activeCount}</span>
        )}
      </button>
      <div className={`${open ? "mt-3 block" : "hidden"} overflow-hidden rounded-3xl border border-ln bg-card lg:block`}>{children}</div>
    </aside>
  );
}
