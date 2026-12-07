"use client";

import {
  type Appointment,
  type Offer,
  appointmentIcs,
  appointmentStatusLabel,
  appointmentTime,
  offerStatusLabel,
} from "@/lib/chat";
import { formatNumber } from "@/lib/format";

const statusTone: Record<string, string> = {
  pending: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  accepted: "bg-emerald-600 text-white",
  confirmed: "bg-emerald-600 text-white",
};
const chip = (status: string) => statusTone[status] ?? "bg-sf text-mu";

const btn = "btn rounded-full px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50";
const primary = `${btn} bg-ac text-on`;
const ghost = `${btn} border-[1.5px] border-ln text-tx hover:border-ac`;

function CardShell({ mine, children }: { mine: boolean; children: React.ReactNode }) {
  return (
    <div
      className={`w-full max-w-[85%] rounded-2xl border p-3.5 text-sm sm:max-w-sm ${
        mine ? "rounded-br-md border-ac/40 bg-card" : "rounded-bl-md border-ln bg-card"
      }`}
    >
      {children}
    </div>
  );
}

export function OfferCard({
  offer,
  me,
  otherName,
  askingPrice,
  busy,
  onRespond,
  onCounter,
}: {
  offer: Offer | undefined;
  me: string;
  otherName: string;
  askingPrice: number | null;
  busy: boolean;
  onRespond: (offer: Offer, action: "accept" | "decline" | "withdraw") => void;
  onCounter: (offer: Offer) => void;
}) {
  if (!offer) return null;
  const mine = offer.from_id === me;
  const below = askingPrice && offer.amount < askingPrice ? Math.round((1 - offer.amount / askingPrice) * 100) : 0;
  const pending = offer.status === "pending";

  return (
    <CardShell mine={mine}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-mu">{mine ? "คุณเสนอราคา" : `${otherName} เสนอราคา`}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${chip(offer.status)}`}>
          {offerStatusLabel[offer.status]}
        </span>
      </div>
      <p
        className={`mt-1 font-display text-2xl font-bold tabular-nums ${
          offer.status === "withdrawn" || offer.status === "declined" ? "text-mu line-through" : "text-ac2 dark:text-ac"
        }`}
      >
        ฿{formatNumber(offer.amount)}
      </p>
      {askingPrice != null && (
        <p className="text-xs text-mu">
          ราคาประกาศ ฿{formatNumber(askingPrice)}
          {below > 0 && ` · ต่ำกว่า ${below}%`}
        </p>
      )}

      {pending && !mine && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button type="button" disabled={busy} onClick={() => onRespond(offer, "accept")} className={primary}>
            ตกลงราคานี้
          </button>
          <button type="button" disabled={busy} onClick={() => onCounter(offer)} className={ghost}>
            เสนอราคากลับ
          </button>
          <button type="button" disabled={busy} onClick={() => onRespond(offer, "decline")} className={ghost}>
            ไม่รับ
          </button>
        </div>
      )}
      {pending && mine && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-mu">รอ {otherName} ตอบ</span>
          <button type="button" disabled={busy} onClick={() => onRespond(offer, "withdraw")} className={ghost}>
            ยกเลิกข้อเสนอ
          </button>
        </div>
      )}
      {offer.status === "accepted" && (
        <p className="mt-2 text-xs text-tx">
          ตกลงราคากันแล้ว นัดดูรถและตรวจเอกสารก่อนจ่ายเงินทุกครั้ง อย่าโอนเงินจองก่อนเห็นรถจริง
        </p>
      )}
    </CardShell>
  );
}

function downloadIcs(a: Appointment, title: string) {
  const blob = new Blob([appointmentIcs(a, title)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "2car-appointment.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AppointmentCard({
  appointment: a,
  me,
  otherName,
  carTitle,
  busy,
  now,
  onRespond,
  onReschedule,
}: {
  appointment: Appointment | undefined;
  me: string;
  otherName: string;
  carTitle: string;
  busy: boolean;
  now: number;
  onRespond: (a: Appointment, action: "confirm" | "decline" | "cancel") => void;
  onReschedule: () => void;
}) {
  if (!a) return null;
  const mine = a.proposer_id === me;
  const past = new Date(a.starts_at).getTime() < now;
  const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.place)}`;
  const live = a.status === "pending" || a.status === "confirmed";

  return (
    <CardShell mine={mine}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-mu">{mine ? "คุณขอนัดดูรถ" : `${otherName} ขอนัดดูรถ`}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${chip(a.status)}`}>
          {past && a.status === "confirmed" ? "ผ่านไปแล้ว" : appointmentStatusLabel[a.status]}
        </span>
      </div>
      <p className={`mt-1.5 font-semibold ${live ? "text-tx" : "text-mu line-through"}`}>{appointmentTime(a.starts_at)}</p>
      <a href={mapHref} target="_blank" rel="noopener noreferrer" className="mt-0.5 block text-sm text-ac2 hover:underline dark:text-ac">
        📍 {a.place}
      </a>
      {a.note && <p className="mt-1 whitespace-pre-wrap text-xs text-mu">{a.note}</p>}

      {a.status === "pending" && !past && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {mine ? (
            <>
              <span className="self-center text-xs text-mu">รอ {otherName} ยืนยัน</span>
              <button type="button" disabled={busy} onClick={() => onRespond(a, "cancel")} className={ghost}>
                ยกเลิกคำขอ
              </button>
            </>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={() => onRespond(a, "confirm")} className={primary}>
                ยืนยันนัด
              </button>
              <button type="button" disabled={busy} onClick={onReschedule} className={ghost}>
                เสนอเวลาอื่น
              </button>
              <button type="button" disabled={busy} onClick={() => onRespond(a, "decline")} className={ghost}>
                สะดวกไม่ได้
              </button>
            </>
          )}
        </div>
      )}
      {a.status === "confirmed" && !past && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button type="button" onClick={() => downloadIcs(a, `ดูรถ ${carTitle}`)} className={primary}>
            เพิ่มลงปฏิทิน
          </button>
          <button type="button" disabled={busy} onClick={onReschedule} className={ghost}>
            เปลี่ยนเวลา
          </button>
          <button type="button" disabled={busy} onClick={() => onRespond(a, "cancel")} className={ghost}>
            ยกเลิกนัด
          </button>
        </div>
      )}
    </CardShell>
  );
}
