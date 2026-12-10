"use client";

import { useEffect, useTransition } from "react";
import { ConfirmButton } from "@/components/dialog";
import { createClient } from "@/lib/supabase/client";
import { notifStore } from "@/lib/ui-store";
import { deleteNotifications } from "./actions";

/** Opening the page marks everything as read (the list still shows what was new). */
export function MarkAllRead({ unread }: { unread: number }) {
  useEffect(() => {
    if (unread === 0) return;
    void createClient()
      .rpc("mark_notifications_read")
      .then(({ error }) => {
        if (!error) notifStore.set(0);
      });
  }, [unread]);
  return null;
}

export function RemoveButton({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      onClick={() => start(() => deleteNotifications(id))}
      disabled={pending}
      aria-label="ลบการแจ้งเตือนนี้"
      className="flex size-8 shrink-0 items-center justify-center rounded-full text-mu opacity-60 transition hover:bg-sf hover:text-tx hover:opacity-100 disabled:opacity-30"
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </button>
  );
}

export function ClearAllButton() {
  const [pending, start] = useTransition();
  return (
    <ConfirmButton
      title="ล้างการแจ้งเตือนทั้งหมด?"
      body="การแจ้งเตือนทุกรายการจะหายไป ส่วนแชท ข้อเสนอ และนัดหมายยังอยู่ครบ"
      confirmLabel="ล้างทั้งหมด"
      onConfirm={() => start(() => deleteNotifications(null))}
      disabled={pending}
      className="rounded-full px-3 py-2 text-sm text-mu hover:bg-sf hover:text-tx disabled:opacity-50"
    >
      {pending ? "กำลังล้าง..." : "ล้างทั้งหมด"}
    </ConfirmButton>
  );
}
