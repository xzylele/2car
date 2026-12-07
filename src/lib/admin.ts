import { notFound } from "next/navigation";
import { requireUser } from "./auth";

// Admin-only pages and actions: guests go to /login, signed-in non-admins get a 404.
export async function requireAdmin(next = "/admin") {
  const { supabase, user } = await requireUser(next);
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (data?.role !== "admin") notFound();
  return { supabase, user };
}
