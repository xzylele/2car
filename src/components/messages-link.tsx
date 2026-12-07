"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** "ข้อความ" in the header, with a live count of chats that have unread messages. */
export function MessagesLink({ initialUnread, className }: { initialUnread: number; className: string }) {
  const [unread, setUnread] = useState(initialUnread);
  const [supabase] = useState(createClient);
  const pathname = usePathname();

  useEffect(() => {
    let alive = true;
    const recount = async () => {
      const { data, error } = await supabase.rpc("my_unread_chats");
      if (alive && !error && typeof data === "number") setUnread(data);
    };
    // Reading a chat marks it read, so recount after moving between pages too.
    const t = setTimeout(recount, 800);
    const channel = supabase
      .channel("header-unread")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
        setTimeout(recount, 800);
      })
      .subscribe();
    return () => {
      alive = false;
      clearTimeout(t);
      void supabase.removeChannel(channel);
    };
  }, [supabase, pathname]);

  return (
    <Link href="/messages" className={`${className} relative`} aria-label={unread ? `ข้อความ (ยังไม่อ่าน ${unread})` : "ข้อความ"}>
      ข้อความ
      {unread > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-ac px-1 text-[11px] font-bold leading-5 text-on">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}
