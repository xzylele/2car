"use client";

import { useTransition } from "react";
import { deleteSavedSearch } from "./actions";

export function RemoveSearchButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm(`ลบการค้นหา "${name}"?`)) start(() => deleteSavedSearch(id));
      }}
      className="rounded-full px-3 py-2 text-sm text-red-600 hover:bg-red-500/10 disabled:opacity-50 dark:text-red-400"
    >
      {pending ? "กำลังลบ..." : "ลบ"}
    </button>
  );
}
