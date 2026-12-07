"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "./supabase/client";
import { isSupabaseConfigured } from "./supabase/env";

// One shared list of the signed-in user's favorite car ids for every heart button on the page.
type State = { ready: boolean; userId: string | null; ids: ReadonlySet<string> };

let state: State = { ready: false, userId: null, ids: new Set() };
let started = false;
const listeners = new Set<() => void>();
const SERVER_STATE: State = { ready: false, userId: null, ids: new Set() };

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

async function loadFor(userId: string | null) {
  if (!userId) return set({ ready: true, userId: null, ids: new Set() });
  const { data } = await createClient().from("favorites").select("car_id").eq("user_id", userId);
  set({ ready: true, userId, ids: new Set((data ?? []).map((r) => r.car_id as string)) });
}

function start() {
  if (started || !isSupabaseConfigured) return;
  started = true;
  const supabase = createClient();
  supabase.auth.getUser().then(({ data }) => loadFor(data.user?.id ?? null));
  supabase.auth.onAuthStateChange((_event, session) => {
    const id = session?.user.id ?? null;
    if (id !== state.userId) void loadFor(id);
  });
}

export function useFavorites() {
  useEffect(start, []);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => SERVER_STATE,
  );
}

/** Returns false when the user must sign in first. */
export async function toggleFavorite(carId: string): Promise<boolean> {
  if (!state.userId) return false;
  const userId = state.userId;
  const had = state.ids.has(carId);

  // Optimistic update, rolled back if the request fails.
  const next = new Set(state.ids);
  if (had) next.delete(carId);
  else next.add(carId);
  set({ ids: next });

  const favorites = createClient().from("favorites");
  const { error } = had
    ? await favorites.delete().eq("user_id", userId).eq("car_id", carId)
    : await favorites.insert({ user_id: userId, car_id: carId });

  if (error) {
    const rollback = new Set(state.ids);
    if (had) rollback.add(carId);
    else rollback.delete(carId);
    set({ ids: rollback });
  }
  return true;
}
