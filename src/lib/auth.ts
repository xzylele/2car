import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

// Only allow same-site relative redirects (blocks "//evil.com" and absolute URLs).
export function safeNext(next: unknown, fallback = "/") {
  // A path on this site only. Browsers read "\" as "/" and drop tabs and newlines, so
  // "/\evil.com" or "/<tab>/evil.com" would leave the site: refuse those as well.
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//")) return fallback;
  if (next.includes(String.fromCharCode(92))) return fallback; // backslash
  if ([...next].some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127)) return fallback;
  return next;
}

export async function getUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

// For pages that need a signed-in user: sends guests to /login and back afterwards.
export async function requireUser(next: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return { supabase, user };
}
