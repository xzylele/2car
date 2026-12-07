"use server";

import { refresh } from "next/cache";
import { getBrands } from "@/lib/cars";
import { createClient } from "@/lib/supabase/server";
import { MAX_SAVED_SEARCHES, describeSearch, filtersFromQuery, searchQuery } from "@/lib/saved-searches";

export type SaveSearchResult =
  | { ok: true; id: string }
  | { ok: false; error: "login" | "empty" | "limit" | "failed" };

async function currentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function saveSearch(rawQuery: string): Promise<SaveSearchResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: "login" };

  // Re-derive the query on the server: only known filter keys and valid values get stored.
  const filters = filtersFromQuery(rawQuery);
  const query = searchQuery(filters);
  if (!query) return { ok: false, error: "empty" };

  const { data: existing } = await supabase
    .from("saved_searches")
    .select("id")
    .eq("user_id", user.id)
    .eq("query", query)
    .maybeSingle();
  if (existing) return { ok: true, id: existing.id as string };

  const { count } = await supabase
    .from("saved_searches")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);
  if ((count ?? 0) >= MAX_SAVED_SEARCHES) return { ok: false, error: "limit" };

  const name = describeSearch(filters, await getBrands()).slice(0, 120);
  const { data, error } = await supabase
    .from("saved_searches")
    .insert({ user_id: user.id, query, name })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "failed" };
  refresh();
  return { ok: true, id: data.id as string };
}

export async function deleteSavedSearch(id: string) {
  const { supabase, user } = await currentUser();
  if (!user) return;
  await supabase.from("saved_searches").delete().eq("id", id).eq("user_id", user.id);
  refresh();
}

/** Called when the user opens the results of a saved search: resets its "new cars" count. */
export async function markSearchSeen(id: string) {
  const { supabase, user } = await currentUser();
  if (!user) return;
  await supabase
    .from("saved_searches")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);
}

/** Push alerts for new cars that match this saved search (0010_car_alerts.sql). */
export async function setSearchNotify(id: string, notify: boolean) {
  const { supabase, user } = await currentUser();
  if (!user) return;
  await supabase.from("saved_searches").update({ notify }).eq("id", id).eq("user_id", user.id);
  refresh();
}

/** Push alerts when a favorite car gets cheaper (0010_car_alerts.sql). */
export async function setPriceDropNotify(notify: boolean) {
  const { supabase, user } = await currentUser();
  if (!user) return;
  await supabase.from("profiles").update({ notify_price_drops: notify }).eq("id", user.id);
  refresh();
}
