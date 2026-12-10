"use client";

import { useSyncExternalStore } from "react";

// Tiny shared values for parts of the page that live in different trees
// (header, bottom tab bar, menu sheet) without a context provider around all of them.
function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  const get = () => value;
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  };
  return {
    get,
    set(next: T) {
      if (Object.is(next, value)) return;
      value = next;
      listeners.forEach((l) => l());
    },
    use: () => useSyncExternalStore(subscribe, get, () => initial),
  };
}

export type Account = { id: string; name: string; avatarPath: string | null; isAdmin: boolean };

/** Chats with unread messages (kept live by the header's unread watcher). */
export const unreadStore = createStore(0);
/** Unread notifications (0021_notifications.sql), kept live by the same watcher. */
export const notifStore = createStore(0);
/** Mobile menu sheet open or closed. */
export const menuStore = createStore(false);
/** Signed-in account; null when signed out, undefined while not known yet. */
export const accountStore = createStore<Account | null | undefined>(undefined);
