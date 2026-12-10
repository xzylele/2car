"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Message } from "@/lib/chat";
import { PUSH_FLAG, previewText } from "@/lib/notify";
import { createClient } from "@/lib/supabase/client";
import { type Account, accountStore, notifStore, unreadStore } from "@/lib/ui-store";
import { BellIcon, ChatIcon } from "./icons";

type Toast = { href: string; title: string; text: string };

const TITLE_PREFIX = /^\(\d+\+?\) /;

/** Tells the tab bar and menu sheet who is signed in (null = nobody). */
export function AccountSetter({ account }: { account: Account | null }) {
  useEffect(() => {
    accountStore.set(account);
  }, [account]);
  return null;
}

/** "ข้อความ" link for the desktop header, with the live unread count. */
export function MessagesLink({ initialUnread, className }: { initialUnread: number; className: string }) {
  const live = unreadStore.use();
  // Until the watcher has started, show the count the server rendered.
  const unread = accountStore.use() ? live : initialUnread;
  return (
    <Link
      href="/messages"
      className={`${className} relative`}
      title="ข้อความ"
      aria-label={unread ? `ข้อความ (ยังไม่อ่าน ${unread})` : "ข้อความ"}
    >
      <ChatIcon className="size-5" />
      {unread > 0 && (
        <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-ac px-1 text-[11px] font-bold leading-5 text-on ring-2 ring-bg">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}

/** Bell for the header: the notification center, with the live unread count. */
export function NotificationsLink({ initialUnread, className }: { initialUnread: number; className: string }) {
  const live = notifStore.use();
  const unread = accountStore.use() ? live : initialUnread;
  return (
    <Link
      href="/notifications"
      className={`${className} relative`}
      title="การแจ้งเตือน"
      aria-label={unread ? `การแจ้งเตือน (ยังไม่อ่าน ${unread})` : "การแจ้งเตือน"}
    >
      <BellIcon className="size-5" />
      {unread > 0 && (
        <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-ac px-1 text-[11px] font-bold leading-5 text-on ring-2 ring-bg">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}

/**
 * Keeps the unread count live for the whole page (header link, tab bar badge) and alerts about
 * new messages while the site is open: "(n)" in the tab title, a toast, and a system
 * notification when the tab is in the background.
 */
export function UnreadWatcher({
  account,
  initialUnread,
  initialNotifications,
}: {
  account: Account;
  initialUnread: number;
  initialNotifications: number;
}) {
  const me = account.id;
  const chats = unreadStore.use();
  const notes = notifStore.use();
  const unread = chats + notes;
  const setUnread = unreadStore.set;
  const [toast, showToast] = useState<Toast | null>(null);
  // A new car alert can arrive twice (notification row and Web Push): show it once.
  const lastToast = useRef({ href: "", at: 0 });
  const setToast = useCallback((t: Toast | null) => {
    if (t) {
      const now = Date.now();
      if (lastToast.current.href === t.href && now - lastToast.current.at < 15000) return;
      lastToast.current = { href: t.href, at: now };
    }
    showToast(t);
  }, []);
  const [supabase] = useState(createClient);
  const pathname = usePathname();
  const router = useRouter();
  const pathRef = useRef(pathname);
  const names = useRef(new Map<string, string>());

  useEffect(() => {
    unreadStore.set(initialUnread);
    notifStore.set(initialNotifications);
    accountStore.set(account);
  }, [account, initialUnread, initialNotifications]);

  // Notification center: recount on every page (opening /notifications marks them read)
  // and show a toast when one arrives while the site is open.
  useEffect(() => {
    let alive = true;
    const recount = async () => {
      const { data, error } = await supabase.rpc("my_unread_notifications");
      if (alive && !error && typeof data === "number") notifStore.set(data);
    };
    const t = setTimeout(recount, 800);
    const channel = supabase
      .channel("header-notifications")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${me}` },
        (payload) => {
          void recount();
          const n = payload.new as { title: string; body: string | null; href: string };
          if (!document.hidden && pathRef.current !== "/notifications") {
            setToast({ href: n.href, title: n.title, text: previewText(n.body ?? "") });
          }
        },
      )
      .subscribe();
    return () => {
      alive = false;
      clearTimeout(t);
      void supabase.removeChannel(channel);
    };
  }, [supabase, pathname, me, setToast]);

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
  }, [supabase, pathname, me, router, setUnread, setToast]);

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
  }, [setToast]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast, setToast]);

  return (
    <>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 md:bottom-6 md:justify-end">
        {toast && (
          <div className="toast-in pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-[18px] border border-ln bg-card p-3 shadow-[0_18px_40px_-20px_rgb(0_0_0/0.6)]">
            <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ac text-on">
              <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
                <path d="M4 5h16v11H9l-5 4V5Z" />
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
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sf text-mu hover:bg-ln hover:text-tx"
            >
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </>
  );
}
