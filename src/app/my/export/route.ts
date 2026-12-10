import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// PDPA right of access: everything the database holds about the signed-in user, as one JSON file.
// Each table is read with the user's own session, so RLS limits it to what they may see anyway.
export async function GET() {
  const user = await getUser();
  if (!user) return new Response("กรุณาเข้าสู่ระบบ", { status: 401 });
  const supabase = await createClient();
  const me = user.id;

  const read = async (label: string, query: PromiseLike<{ data: unknown; error: { message: string } | null }>) => {
    const { data, error } = await query;
    return [label, error ? { error: "ยังไม่มีตารางนี้ หรืออ่านไม่ได้" } : data] as const;
  };

  const conversations = await supabase.from("conversations").select("*").or(`buyer_id.eq.${me},seller_id.eq.${me}`);
  const chatIds = ((conversations.data ?? []) as { id: string }[]).map((c) => c.id);

  const parts = await Promise.all([
    read("profile", supabase.from("profiles").select("*").eq("id", me).maybeSingle()),
    read("cars", supabase.from("cars").select("*, car_images(storage_path, sort_order)").eq("seller_id", me)),
    read("contact", supabase.from("profile_contacts").select("phone, line_id, updated_at").eq("user_id", me).maybeSingle()),
    read("notifications", supabase.from("notifications").select("kind, title, body, href, created_at, read_at").eq("user_id", me)),
    read("favorites", supabase.from("favorites").select("*").eq("user_id", me)),
    read("saved_searches", supabase.from("saved_searches").select("*").eq("user_id", me)),
    read(
      "messages",
      chatIds.length
        ? supabase.from("messages").select("*").in("conversation_id", chatIds).order("id")
        : Promise.resolve({ data: [], error: null }),
    ),
    read("offers", supabase.from("offers").select("*").or(`from_id.eq.${me},to_id.eq.${me}`)),
    read("appointments", supabase.from("appointments").select("*").or(`proposer_id.eq.${me},other_id.eq.${me}`)),
    read("sales", supabase.from("sales").select("*").or(`buyer_id.eq.${me},seller_id.eq.${me}`)),
    read("reviews", supabase.from("reviews").select("*").or(`buyer_id.eq.${me},seller_id.eq.${me}`)),
    read("chat_reports_sent", supabase.from("chat_reports").select("*").eq("reporter_id", me)),
    read("push_subscriptions", supabase.from("push_subscriptions").select("endpoint, created_at").eq("user_id", me)),
  ]);

  const body = {
    exported_at: new Date().toISOString(),
    note: "ข้อมูลของคุณบน 2car ตามสิทธิ์ขอรับสำเนาข้อมูล (PDPA) — รูปภาพดูได้จาก storage_path ในประกาศ",
    account: { id: me, email: user.email, created_at: user.created_at, last_sign_in_at: user.last_sign_in_at },
    conversations: conversations.error ? { error: "ยังไม่มีตารางนี้ หรืออ่านไม่ได้" } : conversations.data,
    ...Object.fromEntries(parts),
  };

  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="2car-my-data-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
