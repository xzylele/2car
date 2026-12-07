import { createClient } from "@supabase/supabase-js";
import { isDemoMode } from "./cars";
import { supabaseAnonKey, supabaseUrl } from "./supabase/env";

export type Review = {
  id: string;
  conversation_id: string;
  seller_id: string;
  buyer_id: string;
  car_title: string;
  rating: number;
  body: string | null;
  reply: string | null;
  replied_at: string | null;
  created_at: string;
  updated_at: string;
  hidden_at: string | null;
  hidden_reason: string | null;
};

export type Sale = {
  conversation_id: string;
  car_id: string | null;
  car_title: string;
  seller_id: string;
  buyer_id: string;
  created_at: string;
};

export type SellerRating = {
  rating_avg: number;
  rating_count: number;
  /** Number of reviews with 1..5 stars (index 0 = 1 star). */
  stars: number[];
};

/** Reviews can be edited this long after they were written (same rule as submit_review in SQL). */
export const REVIEW_EDIT_DAYS = 30;

export const ratingWords = ["", "แย่มาก", "ไม่ค่อยดี", "พอใช้", "ดี", "ดีมาก"];

const anon = () => createClient(supabaseUrl!, supabaseAnonKey!, { auth: { persistSession: false } });
const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

/** Average stars for a seller, or null with no visible reviews (or before 0012 is run). */
export async function getSellerRating(sellerId: string): Promise<SellerRating | null> {
  if (isDemoMode || !isUuid(sellerId)) return null;
  const { data, error } = await anon().rpc("seller_rating", { p_seller: sellerId });
  const row = Array.isArray(data) ? (data[0] as SellerRating | undefined) : undefined;
  if (error || !row || !row.rating_count) return null;
  return { ...row, rating_avg: Number(row.rating_avg) };
}

export type PublicReview = Review & { buyer: { display_name: string | null; avatar_path: string | null } | null };

/** Newest visible reviews of a seller, with the buyer's public name and picture. */
export async function listSellerReviews(sellerId: string, limit = 20): Promise<PublicReview[]> {
  if (isDemoMode || !isUuid(sellerId)) return [];
  const { data, error } = await anon()
    .from("reviews")
    .select("*, buyer:profiles!reviews_buyer_id_fkey(display_name, avatar_path)")
    .eq("seller_id", sellerId)
    .is("hidden_at", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return [];
  return (data ?? []) as unknown as PublicReview[];
}

/** Error codes raised by the review functions in SQL, as Thai messages. */
export function reviewError(message: string) {
  if (message.includes("reviewed")) return "ผู้ซื้อคนเดิมรีวิวไปแล้ว จึงเปลี่ยนผู้ซื้อไม่ได้";
  if (message.includes("too_late")) return `แก้ไขรีวิวได้ภายใน ${REVIEW_EDIT_DAYS} วันหลังเขียนเท่านั้น`;
  if (message.includes("invalid")) return "ข้อมูลไม่ถูกต้อง ลองตรวจอีกครั้ง";
  if (message.includes("not_allowed")) return "บัญชีนี้ทำรายการนี้ไม่ได้";
  if (message.includes("not_found")) return "ไม่พบรายการนี้";
  return "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง";
}
