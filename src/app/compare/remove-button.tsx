"use client";

import { useRouter } from "next/navigation";
import { compareList } from "@/lib/local-list";

// Removes a car from the comparison and from the URL in one go.
export function RemoveFromCompare({ id, ids }: { id: string; ids: string[] }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        compareList.remove(id);
        const rest = ids.filter((x) => x !== id);
        router.replace(rest.length ? `/compare?ids=${rest.join(",")}` : "/compare");
      }}
      className="rounded-full px-3 py-1 text-xs font-semibold text-mu transition-colors hover:bg-sf hover:text-red-600"
    >
      ✕ เอาออก
    </button>
  );
}
