// 2car service worker: shows Web Push alerts (new chat messages, new matching cars, price drops).
// Payload (from supabase/functions/push-new-message): { title, body, url, tag }

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const url = data.url || "/messages";

  event.waitUntil(
    (async () => {
      // A 2car tab on screen shows the alert itself as an in-page toast instead.
      // Chat toasts come from the page's own realtime feed; other alerts are handed over here.
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const visible = windows.filter((c) => c.visibilityState === "visible");
      if (visible.length) {
        if (!String(data.tag || "").startsWith("chat-")) {
          for (const c of visible) c.postMessage({ type: "2car-push", title: data.title, body: data.body, url });
        }
        return;
      }
      await self.registration.showNotification(data.title || "ข้อความใหม่ใน 2car", {
        body: data.body || "",
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        tag: data.tag || "2car-chat",
        renotify: true,
        data: { url },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/messages";
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of windows) {
        if (new URL(c.url).origin === self.location.origin && "focus" in c) {
          await c.focus();
          if ("navigate" in c) await c.navigate(url);
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
