"use client";

import { useState } from "react";
import { type CarSnap, compareList, toggleCompare } from "@/lib/local-list";

export function CompareButton({ car, variant = "chip" }: { car: CarSnap; variant?: "chip" | "full" }) {
  const list = compareList.use();
  const [full, setFull] = useState(false);
  const active = list.some((c) => c.id === car.id);

  function onClick() {
    if (!toggleCompare(car)) {
      setFull(true);
      setTimeout(() => setFull(false), 2000);
    }
  }

  const label = full ? "เทียบได้สูงสุด 3 คัน" : active ? "✓ กำลังเทียบ" : "+ เทียบ";

  if (variant === "full") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className="chip flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-medium"
      >
        {full ? label : active ? "✓ อยู่ในรายการเปรียบเทียบ" : "เปรียบเทียบกับคันอื่น"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={active ? "เอาออกจากการเปรียบเทียบ" : "เพิ่มในการเปรียบเทียบ"}
      className={`rounded-full px-3 py-1 text-xs font-semibold shadow-sm backdrop-blur transition ${
        full
          ? "bg-red-600 text-white"
          : active
            ? "bg-ac text-on"
            : "bg-bg/90 text-tx hover:bg-ac hover:text-on"
      }`}
    >
      {label}
    </button>
  );
}
