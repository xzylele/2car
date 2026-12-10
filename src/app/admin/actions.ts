"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import type { ReportStatus } from "@/lib/reports";
import { CAR_IMAGES_BUCKET } from "@/lib/supabase/env";

const BANNED_SELLER_REASON = "ผู้ขายถูกระงับการใช้งาน";
const isId = (v: string) => /^[0-9a-f-]{36}$/i.test(v);
const reasonFrom = (form: FormData | undefined, fallback: string) =>
  String(form?.get("reason") ?? "").trim().slice(0, 200) || fallback;

// Hide a listing from the public and close its open reports.
export async function hideCar(carId: string, form?: FormData) {
  if (!isId(carId)) return;
  const { supabase, user } = await requireAdmin();
  const reason = reasonFrom(form, "ไม่เป็นไปตามกฎการลงประกาศ");
  const now = new Date().toISOString();

  const { error } = await supabase.from("cars").update({ hidden_at: now, hidden_reason: reason }).eq("id", carId);
  if (error) throw new Error(error.message);
  await supabase
    .from("reports")
    .update({ status: "resolved", admin_note: `ซ่อนประกาศ: ${reason}`, resolved_by: user.id, resolved_at: now })
    .eq("car_id", carId)
    .eq("status", "open");
  refresh();
}

// Featured listings (0022_featured.sql): badge, first in search, "รถแนะนำ" on the home page.
const FEATURE_DAYS = [7, 14, 30]; // same choices as FeatureCarForm in parts.tsx

export async function featureCar(carId: string, form?: FormData) {
  if (!isId(carId)) return;
  const { supabase } = await requireAdmin();
  const days = Number(form?.get("days"));
  if (!FEATURE_DAYS.includes(days)) return;
  const until = new Date(Date.now() + days * 24 * 3600_000).toISOString();
  const { error } = await supabase.from("cars").update({ featured_until: until }).eq("id", carId);
  if (error) throw new Error(error.message);
  refresh();
}

export async function unfeatureCar(carId: string) {
  if (!isId(carId)) return;
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("cars").update({ featured_until: null }).eq("id", carId);
  if (error) throw new Error(error.message);
  refresh();
}

export async function unhideCar(carId: string) {
  if (!isId(carId)) return;
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("cars").update({ hidden_at: null, hidden_reason: null }).eq("id", carId);
  if (error) throw new Error(error.message);
  refresh();
}

export async function deleteCarAsAdmin(carId: string) {
  if (!isId(carId)) return;
  const { supabase } = await requireAdmin();
  const { data: images } = await supabase.from("car_images").select("storage_path").eq("car_id", carId);
  if (images && images.length > 0) {
    await supabase.storage.from(CAR_IMAGES_BUCKET).remove(images.map((i) => i.storage_path as string));
  }
  const { error } = await supabase.from("cars").delete().eq("id", carId);
  if (error) throw new Error(error.message);
  refresh();
}

// Close every open report on a listing without touching the listing.
export async function closeReports(carId: string, status: Exclude<ReportStatus, "open">) {
  if (!isId(carId) || (status !== "resolved" && status !== "dismissed")) return;
  const { supabase, user } = await requireAdmin();
  const { error } = await supabase
    .from("reports")
    .update({ status, resolved_by: user.id, resolved_at: new Date().toISOString() })
    .eq("car_id", carId)
    .eq("status", "open");
  if (error) throw new Error(error.message);
  refresh();
}

export async function reopenReport(reportId: string) {
  if (!isId(reportId)) return;
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("reports")
    .update({ status: "open", resolved_by: null, resolved_at: null, admin_note: null })
    .eq("id", reportId);
  if (error) throw new Error(error.message);
  refresh();
}

// Ban a user and hide all of their visible listings.
export async function banUser(userId: string, form?: FormData) {
  if (!isId(userId)) return;
  const { supabase, user } = await requireAdmin("/admin/users");
  if (userId === user.id) throw new Error("ระงับบัญชีตัวเองไม่ได้");

  const { data: target } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (!target) return;
  if (target.role === "admin") throw new Error("ระงับบัญชีแอดมินไม่ได้");

  const now = new Date().toISOString();
  const reason = reasonFrom(form, "ละเมิดกฎการใช้งาน");
  const { error } = await supabase.from("profiles").update({ banned_at: now, banned_reason: reason }).eq("id", userId);
  if (error) throw new Error(error.message);
  await supabase
    .from("cars")
    .update({ hidden_at: now, hidden_reason: BANNED_SELLER_REASON })
    .eq("seller_id", userId)
    .is("hidden_at", null);
  refresh();
}

// Lift a ban and bring back only the listings the ban itself hid.
export async function unbanUser(userId: string) {
  if (!isId(userId)) return;
  const { supabase } = await requireAdmin("/admin/users");
  const { error } = await supabase.from("profiles").update({ banned_at: null, banned_reason: null }).eq("id", userId);
  if (error) throw new Error(error.message);
  await supabase
    .from("cars")
    .update({ hidden_at: null, hidden_reason: null })
    .eq("seller_id", userId)
    .eq("hidden_reason", BANNED_SELLER_REASON);
  refresh();
}

/** Give or remove the "recommended seller" badge. */
export async function setSellerVerified(userId: string, verified: boolean) {
  if (!isId(userId)) return;
  const { supabase } = await requireAdmin("/admin/users");
  const { error } = await supabase
    .from("profiles")
    .update({ verified_at: verified ? new Date().toISOString() : null })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  refresh();
}

/** Close one chat report as handled or as not breaking the rules. */
export async function closeChatReport(reportId: string, status: Exclude<ReportStatus, "open">) {
  if (!isId(reportId) || (status !== "resolved" && status !== "dismissed")) return;
  const { supabase, user } = await requireAdmin("/admin/chats");
  const { error } = await supabase
    .from("chat_reports")
    .update({ status, resolved_by: user.id, resolved_at: new Date().toISOString() })
    .eq("id", reportId);
  if (error) throw new Error(error.message);
  refresh();
}

export async function reopenChatReport(reportId: string) {
  if (!isId(reportId)) return;
  const { supabase } = await requireAdmin("/admin/chats");
  const { error } = await supabase
    .from("chat_reports")
    .update({ status: "open", resolved_by: null, resolved_at: null })
    .eq("id", reportId);
  // 23505: the same person already has another open report on this chat.
  if (error && error.code !== "23505") throw new Error(error.message);
  refresh();
}

// Hide a review that breaks the rules (rude, personal data, not about the sale), or show it again.
export async function setReviewHidden(reviewId: string, hidden: boolean, form?: FormData) {
  if (!isId(reviewId)) return;
  const { supabase } = await requireAdmin("/admin/reviews");
  const { error } = await supabase.rpc("set_review_hidden", {
    p_review: reviewId,
    p_hidden: hidden,
    p_reason: hidden ? reasonFrom(form, "ไม่เป็นไปตามกฎการรีวิว") : null,
  });
  if (error) throw new Error(error.message);
  refresh();
}

// Contact form messages (0013): mark handled, or open again.
export async function setContactMessageDone(messageId: string, done: boolean) {
  if (!isId(messageId)) return;
  const { supabase, user } = await requireAdmin("/admin/contact");
  const { error } = await supabase
    .from("contact_messages")
    .update(
      done
        ? { status: "done", handled_at: new Date().toISOString(), handled_by: user.id }
        : { status: "open", handled_at: null, handled_by: null },
    )
    .eq("id", messageId);
  if (error) throw new Error(error.message);
  refresh();
}

// Featured requests from sellers (0023_featured_requests.sql).
export async function approveFeaturedRequest(requestId: string) {
  if (!isId(requestId)) return;
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("decide_featured_request", { p_request: requestId, p_approve: true });
  if (error && !error.message.includes("already_decided")) throw new Error(error.message);
  refresh();
}

export async function rejectFeaturedRequest(requestId: string, form?: FormData) {
  if (!isId(requestId)) return;
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("decide_featured_request", {
    p_request: requestId,
    p_approve: false,
    p_reason: reasonFrom(form, "ไม่ผ่านเกณฑ์ประกาศเด่น"),
  });
  if (error && !error.message.includes("already_decided")) throw new Error(error.message);
  refresh();
}
