"use client";

import { usePathname, useRouter } from "next/navigation";
import { toggleFavorite, useFavorites } from "@/lib/favorites-store";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function Heart({ filled, className }: { filled: boolean; className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
      <path d="M12 20s-7.5-4.6-9.2-9.3C1.6 7.4 3.8 4 7.2 4c2 0 3.5 1.1 4.8 2.8C13.3 5.1 14.8 4 16.8 4c3.4 0 5.6 3.4 4.4 6.7C19.5 15.4 12 20 12 20Z" />
    </svg>
  );
}

export function FavoriteButton({ carId, variant = "icon" }: { carId: string; variant?: "icon" | "full" }) {
  const { ready, ids } = useFavorites();
  const router = useRouter();
  const pathname = usePathname();
  if (!isSupabaseConfigured) return null;

  const active = ids.has(carId);
  const label = active ? "เอาออกจากรถที่ชอบ" : "บันทึกเป็นรถที่ชอบ";

  async function onClick() {
    const ok = await toggleFavorite(carId);
    if (!ok) router.push(`/login?next=${encodeURIComponent(pathname)}`);
  }

  if (variant === "full") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={!ready}
        aria-pressed={active}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 px-4 py-2.5 font-medium hover:bg-zinc-50 disabled:opacity-60"
      >
        <Heart filled={active} className={`size-5 ${active ? "text-rose-500" : ""}`} />
        {active ? "บันทึกแล้ว" : "บันทึกรถคันนี้"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!ready}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className="rounded-full bg-white/90 p-2 shadow-sm backdrop-blur transition hover:scale-110 disabled:opacity-60"
    >
      <Heart filled={active} className={`size-5 ${active ? "text-rose-500" : "text-zinc-700"}`} />
    </button>
  );
}
