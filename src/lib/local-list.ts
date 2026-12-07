"use client";

import { useSyncExternalStore } from "react";

// Small snapshot of a car, enough to draw a chip or mini card without a fetch.
export type CarSnap = {
  id: string;
  title: string;
  image: string | null;
  price: number;
  year: number;
  mileage: number;
};

const EMPTY: CarSnap[] = [];

// A list of car snapshots kept in localStorage and shared by every component (and tab) using it.
export function createLocalList(key: string, max: number) {
  let cache: CarSnap[] | null = null;
  const listeners = new Set<() => void>();

  function read(): CarSnap[] {
    if (cache) return cache;
    try {
      const parsed = JSON.parse(localStorage.getItem(key) ?? "[]");
      cache = Array.isArray(parsed) ? (parsed as CarSnap[]).slice(0, max) : [];
    } catch {
      cache = [];
    }
    return cache;
  }

  function write(next: CarSnap[]) {
    cache = next.slice(0, max);
    try {
      localStorage.setItem(key, JSON.stringify(cache));
    } catch {
      // storage full or blocked: keep the in-memory copy
    }
    listeners.forEach((l) => l());
  }

  function subscribe(l: () => void) {
    listeners.add(l);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) {
        cache = null;
        l();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  }

  return {
    max,
    use: () => useSyncExternalStore(subscribe, read, () => EMPTY),
    get: read,
    set: write,
    has: (id: string) => read().some((c) => c.id === id),
    remove: (id: string) => write(read().filter((c) => c.id !== id)),
    clear: () => write([]),
  };
}

export const compareList = createLocalList("2car:compare", 3);
export const recentList = createLocalList("2car:recent", 8);

/** Adds or removes a car from the comparison. Returns false if the list is already full. */
export function toggleCompare(car: CarSnap): boolean {
  if (compareList.has(car.id)) {
    compareList.remove(car.id);
    return true;
  }
  const list = compareList.get();
  if (list.length >= compareList.max) return false;
  compareList.set([...list, car]);
  return true;
}

export function rememberViewed(car: CarSnap) {
  recentList.set([car, ...recentList.get().filter((c) => c.id !== car.id)]);
}
