"use client";

import { useState, type ReactNode } from "react";
import { FilterIcon } from "./icons";

// On mobile the filters collapse behind a button; on desktop they are always shown.
export function FilterPanel({ children, activeCount }: { children: ReactNode; activeCount: number }) {
  const [open, setOpen] = useState(false);

  return (
    <aside className="h-fit lg:sticky lg:top-20">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-ln bg-card px-4 py-2.5 text-sm font-medium lg:hidden"
      >
        <FilterIcon />
        ตัวกรอง{activeCount > 0 && ` (${activeCount})`}
      </button>
      <div
        className={`${open ? "mt-3 block" : "hidden"} rounded-2xl border border-ln bg-card p-4 lg:block`}
      >
        <h2 className="mb-3 hidden font-semibold lg:block">ตัวกรอง</h2>
        {children}
      </div>
    </aside>
  );
}
