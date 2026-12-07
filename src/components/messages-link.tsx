"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Message } from "@/lib/chat";
import { PUSH_FLAG, previewText } from "@/lib/notify";
import { createClient } from "@/lib/supabase/client";

type Toast = { href: string; title: string; text: string };

const TITLE_PREFIX = /^\(\d+\+?\) /;

/**
 * "ข้อความ" in the header, with a live count of chats that have unread messages.
 * Also alerts about new messages while the site is open: "(n)" in the tab title,
 * a small toast on other pages, and a system notification when the tab is in the background.
 */
export function MessagesLink({ me, initialUnread, className }: { me: string; initialUnread: number; className: string }) {
  const [unread, setUnread] = useState(initialUnread);
  const [toast, setToast] = useState<Toast | null>(null);
  const [supabase] = useState(createClient);
  const pathname = usePathname();
  const router = useRouter();
  const pathRef = useRef(pathname);
  const names = useRef(new Map<string, string>());

  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    let alive = true;
    const recount = async () => {
      const { data, error } = await supabase.rpc("my_unread_chats");
      if (alive && !error && typeof data === "number") setUnread(data);
    };
    const senderName = async (id: string) => {
      const known = names.current.get(id);
      if (known) return known;
      const { data } = await supabase.from("profiles").select("display_name").eq("id", id).maybeSingle();
      const name = data?.display_name?.trim() || "ผู้ใช้ 2car";
      names.current.set(id, name);
      return name;
    };
    const alert = async (m: Message) => {
      const onThread = pathRef.current === `/messages/${m.conversation_id}`;
      if (onThread && !document.hidden) return;
      const name = await senderName(m.sender_id);
      const text = previewText(m.body);
      if (!alive) return;
      if (!document.hidden) {
        setToast({ href: `/messages/${m.conversation_id}`, title: `ข้อความใหม่จาก ${name}`, text });
        return;
      }
      // In the background: the service worker shows it when push is on; otherwise do it here.
      if (localStorage.getItem(PUSH_FLAG) === "on" || !("Notification" in window)) return;
      if (Notification.permission !== "granted") return;
      const n = new Notification(`ข้อความใหม่จาก ${name}`, {
        body: text,
        icon: "/favicon.ico",
        tag: `chat-${m.conversation_id}`,
      });
      n.onclick = () => {
        window.focus();
        router.push(`/messages/${m.conversation_id}`);
        n.close();
      };
    };

    // Reading a chat marks it read, so recount after moving between pages too.
    const t = setTimeout(recount, 800);
    const channel = supabase
      .channel("header-unread")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
        setTimeout(recount, 800);
        const m = payload.new as Message;
        // Appointment reminders are posted under one person's name but are for both.
        if (m.sender_id !== me || m.kind === "reminder") void alert(m);
      })
      .subscribe();
    return () => {
      alive = false;
      clearTimeout(t);
      void supabase.removeChannel(channel);
    };
  }, [supabase, pathname, me, router]);

  // "(2) 2car" in the tab title. Next rewrites <title> on navigation, so watch it and re-apply.
  useEffect(() => {
    const apply = () => {
      const base = document.title.replace(TITLE_PREFIX, "");
      const next = unread > 0 ? `(${unread > 9 ? "9+" : unread}) ${base}` : base;
      if (document.title !== next) document.title = next;
    };
    apply();
    const el = document.querySelector("title");
    if (!el) return;
    const observer = new MutationObserver(apply);
    observer.observe(el, { childList: true, characterData: true, subtree: true });
    return () => {
      observer.disconnect();
      document.title = document.title.replace(TITLE_PREFIX, "");
    };
  }, [unread]);

  // Alerts the service worker hands over while this tab is on screen (new cars, price drops).
  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw) return;
    const onMessage = (e: MessageEvent) => {
      const d = e.data as { type?: string; title?: string; body?: string; url?: string } | null;
      if (d?.type !== "2car-push" || !d.url?.startsWith("/")) return;
      setToast({ href: d.url, title: d.title ?? "แจ้งเตือนจาก 2car", text: previewText(d.body ?? "") });
    };
    sw.addEventListener("message", onMessage);
    return () => sw.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <>
      <Link href="/messages" className={`${className} relative`} aria-label={unread ? `ข้อความ (ยังไม่อ่าน ${unread})` : "ข้อความ"}>
        ข้อความ
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-ac px-1 text-[11px] font-bold leading-5 text-on">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 sm:bottom-6 sm:justify-end">
        {toast && (
          <div className="toast-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-ln bg-card p-3 shadow-2xl">
            <span aria-hidden className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-ac text-on">
              <svg viewBox="0 0 20 20" className="size-4" fill="currentColor">
                <path d="M3 5.5A2.5 2.5 0 0 1 5.5 3h9A2.5 2.5 0 0 1 17 5.5v6a2.5 2.5 0 0 1-2.5 2.5H9l-3.6 2.7A.9.9 0 0 1 4 16v-2.1A2.5 2.5 0 0 1 3 11.5v-6Z" />
              </svg>
            </span>
            <Link
              href={toast.href}
              onClick={() => setToast(null)}
              className="min-w-0 flex-1 text-left"
            >
              <p className="truncate text-sm font-semibold text-tx">{toast.title}</p>
              <p className="truncate text-sm text-mu">{toast.text}</p>
            </Link>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="ปิด"
              className="-m-1 rounded-full p-1 text-mu hover:bg-sf hover:text-tx"
            >
              ✕
            </button>
          </div>
        )}
      </div>
    </>
  );
}
