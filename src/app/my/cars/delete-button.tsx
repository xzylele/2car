"use client";

import { useTransition } from "react";
import { deleteCar } from "./actions";

export function DeleteCarButton({ carId, title }: { carId: string; title: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm(`ลบประกาศ "${title}" และรูปทั้งหมด? การลบย้อนกลับไม่ได้`)) start(() => deleteCar(carId));
      }}
      className="rounded-lg px-3 py-1.5 text-sm text-red-600 hover:bg-red-500/10 disabled:opacity-50"
    >
      {pending ? "กำลังลบ..." : "ลบ"}
    </button>
  );
}
