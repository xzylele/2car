"use client";

import { useTransition } from "react";
import { ConfirmButton } from "@/components/dialog";
import { deleteCar } from "./actions";

export function DeleteCarButton({ carId, title }: { carId: string; title: string }) {
  const [pending, start] = useTransition();
  return (
    <ConfirmButton
      title="ลบประกาศนี้?"
      body={
        <>
          <b className="font-semibold text-tx">{title}</b> และรูปทั้งหมดจะถูกลบ ย้อนกลับไม่ได้
        </>
      }
      confirmLabel="ลบประกาศ"
      onConfirm={() => start(() => deleteCar(carId))}
      disabled={pending}
      className="rounded-lg px-3 py-1.5 text-sm text-red-600 hover:bg-red-500/10 disabled:opacity-50 dark:text-red-400"
    >
      {pending ? "กำลังลบ..." : "ลบ"}
    </ConfirmButton>
  );
}
