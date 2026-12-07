"use client";

import { useEffect, useState } from "react";
import { PUSH_FLAG, VAPID_PUBLIC_KEY, base64UrlToBytes, pushSupported } from "@/lib/notify";
import { createClient } from "@/lib/supabase/client";

type State = "loading" | "unsupported" | "denied" | "off" | "on" | "busy";

/** Turns new-message alerts on or off for this browser (Web Push when set up, else in-tab only). */
export function NotificationToggle() {
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState<string | null>(null);
  const [supabase] = useState(createClient);

  useEffect(() => {
    let alive = true;
    void (async () => {
      let next: State;
      if (!("Notification" in window)) next = "unsupported";
      else if (Notification.permission === "denied") next = "denied";
      else if (Notification.permission !== "granted") next = "off";
      else if (!pushSupported()) next = "on";
      else {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const sub = await reg?.pushManager.getSubscription();
        next = sub ? "on" : "off";
        localStorage.setItem(PUSH_FLAG, sub ? "on" : "off");
      }
      if (alive) setState(next);
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function enable() {
    setError(null);
    setState("busy");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState(permission === "denied" ? "denied" : "off");
      if (pushSupported()) {
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: base64UrlToBytes(VAPID_PUBLIC_KEY),
          }));
        const json = sub.toJSON();
        const { error: saveError } = await supabase.rpc("save_push_subscription", {
          p_endpoint: sub.endpoint,
          p_p256dh: json.keys?.p256dh ?? "",
          p_auth: json.keys?.auth ?? "",
        });
        if (saveError) throw saveError;
        localStorage.setItem(PUSH_FLAG, "on");
      }
      setState("on");
    } catch {
      setError("เปิดการแจ้งเตือนไม่สำเร็จ ลองใหม่อีกครั้ง");
      setState("off");
    }
  }

  async function disable() {
    setError(null);
    setState("busy");
    try {
      const reg = await navigator.serviceWorker?.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
        await sub.unsubscribe();
      }
    } finally {
      localStorage.setItem(PUSH_FLAG, "off");
      setState("off");
    }
  }

  if (state === "loading" || state === "unsupported") return null;

  const pushReady = VAPID_PUBLIC_KEY.length > 0;
  const on = state === "on";

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-ln bg-card px-4 py-3 text-sm">
      <span aria-hidden className={`flex size-9 shrink-0 items-center justify-center rounded-full ${on ? "bg-ac text-on" : "bg-sf text-mu"}`}>
        <svg viewBox="0 0 20 20" className="size-4" fill="currentColor">
          <path d="M10 2a5 5 0 0 0-5 5v2.6l-1.3 2.6A1 1 0 0 0 4.6 14h10.8a1 1 0 0 0 .9-1.8L15 9.6V7a5 5 0 0 0-5-5Zm-2 13.5a2 2 0 0 0 4 0H8Z" />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-tx">
          {state === "denied" ? "การแจ้งเตือนถูกปิดในเบราว์เซอร์" : on ? "เปิดแจ้งเตือนข้อความใหม่แล้ว" : "แจ้งเตือนเมื่อมีข้อความใหม่"}
        </p>
        <p className="text-mu">
          {state === "denied"
            ? "อนุญาตการแจ้งเตือนของเว็บนี้ในการตั้งค่าเบราว์เซอร์ แล้วรีเฟรชหน้า"
            : pushReady
              ? "เด้งเตือนบนเครื่องนี้ แม้ปิดหน้าเว็บไปแล้ว"
              : "เด้งเตือนบนเครื่องนี้ระหว่างที่เปิดเว็บ 2car ค้างไว้"}
        </p>
        {error && <p className="mt-1 text-red-600 dark:text-red-400">{error}</p>}
      </div>
      {state !== "denied" && (
        <button
          type="button"
          onClick={on ? disable : enable}
          disabled={state === "busy"}
          className={`btn rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-60 ${
            on ? "border-[1.5px] border-ln text-tx hover:border-ac" : "bg-ac text-on"
          }`}
        >
          {state === "busy" ? "กำลังตั้งค่า..." : on ? "ปิด" : "เปิดแจ้งเตือน"}
        </button>
      )}
    </div>
  );
}
