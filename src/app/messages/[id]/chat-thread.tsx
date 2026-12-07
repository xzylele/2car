"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MAX_MESSAGE_LENGTH, type Message, chatErrorText, clockTime, dayLabel } from "@/lib/chat";
import { createClient } from "@/lib/supabase/client";

type Pending = Message & { pending?: boolean };

const QUICK_REPLIES = ["รถยังอยู่ไหมครับ/คะ", "ขอดูรถได้วันไหน", "ราคาต่อรองได้ไหม", "ขอรูปเพิ่มได้ไหม"];

export function ChatThread({
  conversationId,
  me,
  otherName,
  initialMessages,
  blocked,
}: {
  conversationId: string;
  me: string;
  otherName: string;
  initialMessages: Message[];
  blocked: "by_me" | "by_other" | null;
}) {
  const [supabase] = useState(createClient);
  const [messages, setMessages] = useState<Pending[]>(initialMessages);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const tempId = useRef(-1);

  // Live: new messages in this chat (both sides), and mark them read while the page is open.
  useEffect(() => {
    void supabase.rpc("mark_conversation_read", { p_conversation: conversationId });
    const channel = supabase
      .channel(`chat-${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const m = payload.new as Message;
          setMessages((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]));
          if (m.sender_id !== me) void supabase.rpc("mark_conversation_read", { p_conversation: conversationId });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, conversationId, me]);

  // Keep the newest message in view.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  async function send(body: string) {
    const trimmed = body.trim();
    if (!trimmed || blocked) return;
    setError(null);
    const temp: Pending = {
      id: tempId.current--,
      conversation_id: conversationId,
      sender_id: me,
      body: trimmed,
      created_at: new Date().toISOString(),
      pending: true,
    };
    setMessages((list) => [...list, temp]);
    setText("");

    const { data, error: err } = await supabase
      .from("messages")
      .insert({ conversation_id: conversationId, sender_id: me, body: trimmed })
      .select()
      .single();

    setMessages((list) => {
      const rest = list.filter((m) => m.id !== temp.id);
      if (err || !data) return rest;
      const saved = data as Message;
      // Realtime may have delivered it already.
      return rest.some((m) => m.id === saved.id) ? rest : [...rest, saved];
    });
    if (err) {
      setError(chatErrorText(err.message));
      setText(trimmed);
    }
  }

  return (
    <>
      <div ref={listRef} className="flex flex-1 flex-col overflow-y-auto bg-sf/50 px-3 py-4 sm:px-5" aria-live="polite">
        {/* mt-auto keeps a short chat at the bottom, next to the composer */}
        <div className="mt-auto space-y-1.5">
        {messages.length === 0 && (
          <div className="mx-auto mt-6 max-w-sm text-center text-sm text-mu">
            <p>เริ่มคุยกับ {otherName} ได้เลย</p>
            <p className="mt-1">อย่าโอนเงินจองก่อนเห็นรถจริง และอย่าส่งเลขบัญชีหรือรหัส OTP ให้ใคร</p>
          </div>
        )}
        {messages.map((m, i) => {
          const mine = m.sender_id === me;
          const day = dayLabel(m.created_at);
          const showDay = i === 0 || dayLabel(messages[i - 1].created_at) !== day;
          return (
            <div key={m.id}>
              {showDay && (
                <p className="my-3 text-center text-xs text-mu">
                  <span className="rounded-full bg-card px-3 py-1">{day}</span>
                </p>
              )}
              <div className={`flex items-end gap-1.5 ${mine ? "justify-end" : "justify-start"}`}>
                {mine && <span className="text-[11px] text-mu">{m.pending ? "กำลังส่ง" : clockTime(m.created_at)}</span>}
                <p
                  className={`max-w-[78%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm ${
                    mine ? "rounded-br-md bg-ac text-on" : "rounded-bl-md border border-ln bg-card text-tx"
                  } ${m.pending ? "opacity-60" : ""}`}
                >
                  {m.body}
                </p>
                {!mine && <span className="text-[11px] text-mu">{clockTime(m.created_at)}</span>}
              </div>
            </div>
          );
        })}
        </div>
      </div>

      {blocked ? (
        <p className="border-t border-ln p-4 text-center text-sm text-mu">
          {blocked === "by_me"
            ? "คุณบล็อกผู้ใช้นี้ในแชทนี้แล้ว กด “เลิกบล็อก” ด้านบนเพื่อคุยต่อ"
            : "อีกฝ่ายปิดแชทนี้แล้ว ส่งข้อความไม่ได้"}
        </p>
      ) : (
        <div className="border-t border-ln p-3">
          {messages.length === 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK_REPLIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void send(q)}
                  className="chip rounded-full px-3 py-1 text-xs font-medium"
                >
                  {q}
                </button>
              ))}
            </div>
          )}
          {error && (
            <p role="alert" className="mb-2 text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(text);
            }}
            className="flex items-end gap-2"
          >
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send(text);
                }
              }}
              rows={1}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder="พิมพ์ข้อความ… (Enter ส่ง, Shift+Enter ขึ้นบรรทัดใหม่)"
              aria-label="ข้อความ"
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border-[1.5px] border-ln bg-bg px-4 py-2.5 text-sm text-tx focus:border-ac focus:outline-none"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              className="btn h-11 rounded-full bg-ac px-5 text-sm font-semibold text-on disabled:opacity-50"
            >
              ส่ง
            </button>
          </form>
        </div>
      )}
    </>
  );
}
