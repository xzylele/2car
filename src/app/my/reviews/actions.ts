"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth";
import { reviewError } from "@/lib/reviews";

export type ReviewResult = { ok: true } | { ok: false; error: string };

export async function submitReview(conversationId: string, rating: number, body: string): Promise<ReviewResult> {
  const { supabase } = await requireUser("/my/reviews");
  const { error } = await supabase.rpc("submit_review", {
    p_conversation: conversationId,
    p_rating: rating,
    p_body: body.slice(0, 1000),
  });
  if (error) return { ok: false, error: reviewError(error.message) };
  refresh();
  return { ok: true };
}

export async function replyReview(reviewId: string, reply: string): Promise<ReviewResult> {
  const { supabase } = await requireUser("/my/reviews");
  const { error } = await supabase.rpc("reply_review", { p_review: reviewId, p_reply: reply.slice(0, 1000) });
  if (error) return { ok: false, error: reviewError(error.message) };
  refresh();
  return { ok: true };
}
