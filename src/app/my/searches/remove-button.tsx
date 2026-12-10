"use client";

import { useTransition } from "react";
import { ConfirmButton } from "@/components/dialog";
import { deleteSavedSearch } from "./actions";

export function RemoveSearchButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <ConfirmButton
      title="ลบการค้นหานี้?"
      body={
        <>
          <b className="font-semibold text-tx">{name}</b> จะหายจากรายการการค้นหาที่บันทึก
        </>
      }
      confirmLabel="ลบ"
      onConfirm={() => start(() => deleteSavedSearch(id))}
      disabled={pending}
      className="rounded-full px-3 py-2 text-sm text-red-600 hover:bg-red-500/10 disabled:opacity-50 dark:text-red-400"
    >
      {pending ? "กำลังลบ..." : "ลบ"}
    </ConfirmButton>
  );
}
