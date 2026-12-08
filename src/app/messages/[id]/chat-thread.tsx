"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  type Appointment,
  MAX_MESSAGE_LENGTH,
  type Message,
  type Offer,
  chatErrorText,
  clockTime,
  dayLabel,
} from "@/lib/chat";
import { SCAM_WARNING, scamSignals } from "@/lib/scam-check";
import { createClient } from "@/lib/supabase/client";
import { AppointmentCard, OfferCard } from "./chat-cards";
import { AppointmentPanel, OfferPanel } from "./chat-tools";

type Pending = Message & { pending?: boolean };
type PanelState = { kind: "offer"; counterOf: Offer | null } | { kind: "appointment" } | null;
type RpcResult = { error: { message: string } | null };

const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));

const QUICK_REPLIES = ["รถยังอยู่ไหมครับ/คะ", "ขอดูรถได้วันไหน", "ราคาต่อรองได้ไหม", "ขอรูปเพิ่มได้ไหม"];

export function ChatThread({
  conversationId,
  me,
  otherName,
  initialMessages,
  initialOffers,
  initialAppointments,
  blocked,
  role,
  askingPrice,
  carAvailable,
  carTitle,
  province,
  now,
}: {
  conversationId: string;
  me: string;
  otherName: string;
  initialMessages: Message[];
  initialOffers: Offer[];
  initialAppointments: Appointment[];
  blocked: "by_me" | "by_other" | null;
  role: "buyer" | "seller";
  /** Current listing price, or null when the listing is gone. */
  askingPrice: number | null;
  /** Listing still for sale (offers and appointments make sense). */
  carAvailable: boolean;
  carTitle: string;
  province: string | null;
  /** Server time at render, for "already past" labels without a hydration mismatch. */
  now: number;
}) {
  const [supabase] = useState(createClient);
  const [messages, setMessages] = useState<Pending[]>(initialMessages);
  const [offers, setOffers] = useState(() => byId(initialOffers));
  const [appointments, setAppointments] = useState(() => byId(initialAppointments));
  const [panel, setPanel] = useState<PanelState>(null);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const tempId = useRef(-1);
  const lastId = useRef(0);

  useEffect(() => {
    lastId.current = messages.reduce((max, m) => (m.id > max ? m.id : max), 0);
  }, [messages]);

  // Current state of every offer / appointment in this chat (cards show their latest status).
  const refreshRefs = useCallback(async () => {
    const [o, a] = await Promise.all([
      supabase.from("offers").select("*").eq("conversation_id", conversationId),
      supabase.from("appointments").select("*").eq("conversation_id", conversationId),
    ]);
    if (!o.error) setOffers(byId((o.data ?? []) as Offer[]));
    if (!a.error) setAppointments(byId((a.data ?? []) as Appointment[]));
  }, [supabase, conversationId]);

  // Messages newer than the last one shown (in case realtime is slow or off).
  const syncNew = useCallback(async () => {
    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .gt("id", lastId.current)
      .order("id");
    if (!data?.length) return;
    setMessages((list) => [...list, ...(data as Message[]).filter((m) => !list.some((x) => x.id === m.id))]);
  }, [supabase, conversationId]);

  async function act(run: () => PromiseLike<RpcResult>) {
    setBusy(true);
    setError(null);
    const { error: err } = await run();
    if (err) setError(chatErrorText(err.message));
    else setPanel(null);
    await Promise.all([refreshRefs(), syncNew()]);
    setBusy(false);
  }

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
          if (m.kind && m.kind !== "text") void refreshRefs();
          if (m.sender_id !== me) void supabase.rpc("mark_conversation_read", { p_conversation: conversationId });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, conversationId, me, refreshRefs]);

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
          const kind = m.kind ?? "text";
          const offer = kind === "offer" && m.ref_id ? offers.get(m.ref_id) : undefined;
          const appointment = kind === "appointment" && m.ref_id ? appointments.get(m.ref_id) : undefined;
          let content: React.ReactNode;
          if (kind === "event" || kind === "reminder") {
            content = (
              <p className="my-1 text-center text-xs text-mu">
                <span className={`inline-block rounded-full px-3 py-1 ${kind === "reminder" ? "bg-ac/15 font-semibold text-tx" : "bg-card"}`}>
                  {kind === "reminder" ? "⏰ " : `${mine ? "คุณ" : otherName}: `}
                  {m.body} · {clockTime(m.created_at)}
                </span>
              </p>
            );
          } else if (offer || appointment) {
            content = (
              <div className={`flex items-end gap-1.5 ${mine ? "justify-end" : "justify-start"}`}>
                {mine && <span className="text-[11px] text-mu">{clockTime(m.created_at)}</span>}
                {offer ? (
                  <OfferCard
                    offer={offer}
                    me={me}
                    otherName={otherName}
                    askingPrice={askingPrice}
                    busy={busy || !!blocked}
                    onRespond={(o, action) => void act(() => supabase.rpc("respond_offer", { p_offer: o.id, p_action: action }))}
                    onCounter={(o) => setPanel({ kind: "offer", counterOf: o })}
                  />
                ) : (
                  <AppointmentCard
                    appointment={appointment}
                    me={me}
                    otherName={otherName}
                    carTitle={carTitle}
                    busy={busy || !!blocked}
                    now={now}
                    onRespond={(a, action) =>
                      void act(() => supabase.rpc("respond_appointment", { p_appointment: a.id, p_action: action }))
                    }
                    onReschedule={() => setPanel({ kind: "appointment" })}
                  />
                )}
                {!mine && <span className="text-[11px] text-mu">{clockTime(m.created_at)}</span>}
              </div>
            );
          } else {
            content = (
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
            );
            // Warn the reader (never the sender) when a message looks like a common scam.
            const signals = mine ? [] : scamSignals(m.body);
            if (signals.length > 0) {
              content = (
                <>
                  {content}
                  <div
                    role="note"
                    className="mt-1 max-w-[85%] rounded-2xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200"
                  >
                    <p className="font-semibold">⚠️ ระวังมิจฉาชีพ</p>
                    <ul className="mt-0.5 space-y-0.5">
                      {signals.map((sg) => (
                        <li key={sg}>{SCAM_WARNING[sg]}</li>
                      ))}
                    </ul>
                    <p className="mt-1 text-amber-900/80 dark:text-amber-200/80">
                      ถ้าน่าสงสัย กด &ldquo;รายงาน&rdquo; ที่หัวแชทเพื่อแจ้งทีมงาน
                    </p>
                  </div>
                </>
              );
            }
          }
          return (
            <div key={m.id}>
              {showDay && (
                <p className="my-3 text-center text-xs text-mu">
                  <span className="rounded-full bg-card px-3 py-1">{day}</span>
                </p>
              )}
              {content}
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
          {panel?.kind === "offer" && (
            <OfferPanel
              counterOf={panel.counterOf}
              askingPrice={askingPrice}
              busy={busy}
              onClose={() => setPanel(null)}
              onSubmit={(amount) =>
                void act(() =>
                  panel.counterOf
                    ? supabase.rpc("respond_offer", { p_offer: panel.counterOf.id, p_action: "counter", p_amount: amount })
                    : supabase.rpc("make_offer", { p_conversation: conversationId, p_amount: amount }),
                )
              }
            />
          )}
          {panel?.kind === "appointment" && (
            <AppointmentPanel
              province={province}
              busy={busy}
              onClose={() => setPanel(null)}
              onSubmit={(startsAt, place, note) =>
                void act(() =>
                  supabase.rpc("propose_appointment", {
                    p_conversation: conversationId,
                    p_starts_at: startsAt,
                    p_place: place,
                    p_note: note || null,
                  }),
                )
              }
            />
          )}
          {carAvailable && !panel && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {role === "buyer" && (
                <button
                  type="button"
                  onClick={() => setPanel({ kind: "offer", counterOf: null })}
                  className="chip rounded-full px-3 py-1 text-xs font-semibold"
                >
                  💰 เสนอราคา
                </button>
              )}
              <button
                type="button"
                onClick={() => setPanel({ kind: "appointment" })}
                className="chip rounded-full px-3 py-1 text-xs font-semibold"
              >
                📅 นัดดูรถ
              </button>
            </div>
          )}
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
          {scamSignals(text).includes("otp") && (
            <p className="mb-2 text-xs text-amber-800 dark:text-amber-200">
              ⚠️ อย่าส่งรหัส OTP หรือรหัสผ่านให้ใคร แม้อีกฝ่ายจะบอกว่าเป็นทีมงาน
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
