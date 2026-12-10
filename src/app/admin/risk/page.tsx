import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { formatNumber, formatPrice } from "@/lib/format";
import { marketRatios } from "@/lib/market-price";
import { SCAM_LABEL, type ScamSignal, scamSignals } from "@/lib/scam-check";
import { type AdminCar, Badge, CarThumb, Empty, HideCarForm, adminCarTitle, dateTime } from "../parts";

export const metadata: Metadata = { title: "น่าสงสัย" };

const DAY_MS = 86_400_000;
const requestTime = () => Date.now();

/** Price below this share of the market median is flagged. */
const LOW_PRICE_RATIO = 0.7;
/** A seller whose account is this new and who listed this many cars this week is flagged. */
const NEW_ACCOUNT_DAYS = 7;
const NEW_ACCOUNT_CARS = 3;
/** Chat messages are scanned this far back. */
const CHAT_DAYS = 7;

type RiskCar = Omit<AdminCar, "brands" | "seller"> & {
  mileage: number;
  description: string | null;
  brands: { name: string; slug: string };
  seller: { display_name: string | null; banned_at: string | null; created_at: string; contact: { phone: string | null } | null } | null;
};

const CAR_SELECT =
  "id, model, sub_model, year, price, mileage, description, status, hidden_at, hidden_reason, created_at, seller_id, brands!inner(name, slug), car_images(storage_path, sort_order), seller:profiles!cars_seller_id_fkey(display_name, banned_at, created_at, contact:profile_contacts(phone))";

/** strong: worth a look on its own (price, wording). Weak signals only add context to it. */
type Flag = { label: string; tone: "danger" | "accent" | "muted"; strong: boolean };

/** Thai mobile numbers are written many ways: compare the last 9 digits. */
const phoneKey = (p: string | null) => {
  const d = (p ?? "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : null;
};

export default function AdminRiskPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-tx">ประกาศและแชทที่น่าสงสัย</h1>
      <p className="mt-1 text-mu">
        ระบบคัดมาให้อัตโนมัติจากราคา ข้อความ และพฤติกรรมบัญชี ไม่ได้แปลว่าเป็นมิจฉาชีพเสมอไป ตรวจดูก่อนซ่อนหรือระงับ
      </p>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-3xl bg-sf" />}>
        <Risk />
      </Suspense>
    </div>
  );
}

async function Risk() {
  const { supabase } = await requireAdmin("/admin/risk");
  const now = requestTime();
  const chatSince = new Date(now - CHAT_DAYS * DAY_MS).toISOString();

  const [carsRes, msgRes, phonesRes] = await Promise.all([
    supabase
      .from("cars")
      .select(CAR_SELECT)
      .in("status", ["active", "reserved"])
      .is("hidden_at", null)
      .order("created_at", { ascending: false })
      .limit(1000),
    // Admins can read every chat through RLS (0008_chat.sql).
    supabase
      .from("messages")
      .select("id, conversation_id, sender_id, body, created_at, sender:profiles!messages_sender_id_fkey(display_name, banned_at)")
      .eq("kind", "text")
      .gte("created_at", chatSince)
      .order("created_at", { ascending: false })
      .limit(3000),
    // Admins read every contact through RLS (0020_security_hardening.sql).
    supabase
      .from("profile_contacts")
      .select("phone, profiles!inner(id, display_name, banned_at)")
      .not("phone", "is", null)
      .limit(5000),
  ]);

  if (carsRes.error) {
    return <p className="mt-6 text-sm text-red-600 dark:text-red-400">โหลดข้อมูลไม่สำเร็จ: {carsRes.error.message}</p>;
  }
  const cars = (carsRes.data ?? []) as unknown as RiskCar[];

  // Accounts sharing one phone number.
  type PhoneOwner = { id: string; display_name: string | null; banned_at: string | null };
  const byPhone = new Map<string, PhoneOwner[]>();
  for (const row of (phonesRes.data ?? []) as unknown as { phone: string; profiles: PhoneOwner }[]) {
    const key = phoneKey(row.phone);
    if (key) byPhone.set(key, [...(byPhone.get(key) ?? []), row.profiles]);
  }
  const sharedPhones = [...byPhone.entries()].filter(([, owners]) => owners.length > 1);

  // New accounts listing many cars at once.
  const recentBySeller = new Map<string, number>();
  for (const c of cars) {
    if (now - new Date(c.created_at).getTime() < NEW_ACCOUNT_DAYS * DAY_MS) {
      recentBySeller.set(c.seller_id, (recentBySeller.get(c.seller_id) ?? 0) + 1);
    }
  }

  const ratios = await marketRatios(cars);

  const flagged = cars
    .map((c) => {
      const flags: Flag[] = [];
      const r = ratios.get(c.id);
      if (r && r.ratio < LOW_PRICE_RATIO) {
        flags.push({
          label: `ถูกกว่าราคากลาง ${Math.round((1 - r.ratio) * 100)}% (กลาง ${formatPrice(r.mid)})`,
          tone: "danger",
          strong: true,
        });
      }
      for (const s of scamSignals(c.description)) {
        flags.push({ label: `คำบรรยาย: ${SCAM_LABEL[s]}`, tone: "danger", strong: true });
      }
      const accountAge = c.seller ? now - new Date(c.seller.created_at).getTime() : Infinity;
      const recent = recentBySeller.get(c.seller_id) ?? 0;
      if (accountAge < NEW_ACCOUNT_DAYS * DAY_MS && recent >= NEW_ACCOUNT_CARS) {
        flags.push({ label: `บัญชีใหม่ ลง ${recent} คันใน ${NEW_ACCOUNT_DAYS} วัน`, tone: "muted", strong: false });
      }
      const owners = byPhone.get(phoneKey(c.seller?.contact?.phone ?? null) ?? "") ?? [];
      if (owners.length > 1) {
        flags.push({ label: `เบอร์โทรซ้ำกับ ${owners.length - 1} บัญชีอื่น`, tone: "accent", strong: true });
      }
      return { car: c, flags };
    })
    .filter((x) => x.flags.some((f) => f.strong))
    .sort((a, b) => b.flags.length - a.flags.length);

  // New accounts that listed many cars this week: one row per seller (dealers do this too).
  const newSellers = [...recentBySeller.entries()]
    .map(([id, count]) => ({ id, count, seller: cars.find((c) => c.seller_id === id)?.seller ?? null }))
    .filter(
      (x) =>
        x.count >= NEW_ACCOUNT_CARS &&
        x.seller &&
        now - new Date(x.seller.created_at).getTime() < NEW_ACCOUNT_DAYS * DAY_MS,
    )
    .sort((a, b) => b.count - a.count);

  // Chat senders whose messages look like scams.
  type Msg = {
    id: number;
    conversation_id: string;
    sender_id: string;
    body: string;
    created_at: string;
    sender: { display_name: string | null; banned_at: string | null } | null;
  };
  const senders = new Map<string, { name: string; banned: boolean; signals: Set<ScamSignal>; msgs: Msg[]; chats: Set<string> }>();
  for (const m of (msgRes.data ?? []) as unknown as Msg[]) {
    const sig = scamSignals(m.body);
    if (sig.length === 0) continue;
    const s = senders.get(m.sender_id) ?? {
      name: m.sender?.display_name ?? "ไม่ระบุชื่อ",
      banned: !!m.sender?.banned_at,
      signals: new Set<ScamSignal>(),
      msgs: [],
      chats: new Set<string>(),
    };
    sig.forEach((x) => s.signals.add(x));
    s.msgs.push(m);
    s.chats.add(m.conversation_id);
    senders.set(m.sender_id, s);
  }
  const chatRows = [...senders.entries()].sort((a, b) => b[1].chats.size - a[1].chats.size || b[1].msgs.length - a[1].msgs.length);

  return (
    <>
      <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Count label="ประกาศที่ติดธง" value={flagged.length} />
        <Count label={`คนส่งข้อความเสี่ยง (${CHAT_DAYS} วัน)`} value={chatRows.length} />
        <Count label="เบอร์โทรที่ใช้หลายบัญชี" value={sharedPhones.length} />
        <Count label="บัญชีใหม่ลงหลายคัน" value={newSellers.length} weak />
      </section>

      <h2 className="mt-8 text-lg font-semibold text-tx">ประกาศ</h2>
      {flagged.length === 0 ? (
        <div className="mt-3">
          <Empty>ไม่พบประกาศที่น่าสงสัย</Empty>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {flagged.map(({ car, flags }) => (
            <li key={car.id} className="flex flex-col gap-4 rounded-3xl border border-ln bg-card p-4 sm:flex-row">
              <CarThumb car={car as unknown as AdminCar} />
              <div className="min-w-0 flex-1">
                <Link href={`/cars/${car.id}`} target="_blank" className="font-semibold text-tx hover:text-ac2">
                  {adminCarTitle(car as unknown as AdminCar)}
                </Link>
                <p className="text-sm text-mu">
                  {formatPrice(car.price)} · ลงเมื่อ {dateTime.format(new Date(car.created_at))} · ผู้ขาย{" "}
                  <Link href={`/admin/cars?seller=${car.seller_id}`} className="hover:text-ac2">
                    {car.seller?.display_name ?? "ไม่ระบุชื่อ"}
                  </Link>
                  {car.seller?.banned_at && " (ถูกระงับ)"}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {flags.map((f) => (
                    <Badge key={f.label} tone={f.tone}>
                      {f.label}
                    </Badge>
                  ))}
                </div>
                <div className="mt-3">
                  <HideCarForm carId={car.id} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-lg font-semibold text-tx">ข้อความในแชท {CHAT_DAYS} วันล่าสุด</h2>
      {msgRes.error ? (
        <p className="mt-3 text-sm text-mu">อ่านแชทไม่ได้: {msgRes.error.message}</p>
      ) : chatRows.length === 0 ? (
        <div className="mt-3">
          <Empty>ไม่พบข้อความที่น่าสงสัย</Empty>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {chatRows.map(([id, s]) => (
            <li key={id} className="rounded-3xl border border-ln bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/admin/cars?seller=${id}`} className="font-semibold text-tx hover:text-ac2">
                  {s.name}
                </Link>
                {s.banned && <Badge tone="danger">ถูกระงับแล้ว</Badge>}
                <span className="text-xs text-mu">
                  {formatNumber(s.msgs.length)} ข้อความ ใน {formatNumber(s.chats.size)} แชท
                </span>
                {[...s.signals].map((x) => (
                  <Badge key={x} tone={x === "otp" || x === "deposit" ? "danger" : "muted"}>
                    {SCAM_LABEL[x]}
                  </Badge>
                ))}
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {s.msgs.slice(0, 3).map((m) => (
                  <li key={m.id} className="rounded-xl bg-sf px-3 py-1.5 text-tx">
                    <span className="mr-2 text-xs text-mu">{dateTime.format(new Date(m.created_at))}</span>
                    {m.body.length > 160 ? `${m.body.slice(0, 160)}…` : m.body}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-mu">
                ระงับบัญชีได้ที่แท็บ{" "}
                <Link href="/admin/users" className="text-ac2 hover:underline dark:text-ac">
                  ผู้ใช้
                </Link>
              </p>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-lg font-semibold text-tx">เบอร์โทรที่ใช้หลายบัญชี</h2>
      {sharedPhones.length === 0 ? (
        <div className="mt-3">
          <Empty>ไม่พบเบอร์ซ้ำ</Empty>
        </div>
      ) : (
        <ul className="mt-3 space-y-2">
          {sharedPhones.map(([key, owners]) => (
            <li key={key} className="flex flex-wrap items-center gap-2 rounded-2xl border border-ln bg-card px-4 py-3 text-sm">
              <span className="font-semibold tabular-nums text-tx">…{key.slice(-4)}</span>
              <span className="text-mu">ใช้โดย</span>
              {owners.map((o) => (
                <Link key={o.id} href={`/admin/cars?seller=${o.id}`} className="chip rounded-full px-3 py-1 text-xs font-medium">
                  {o.display_name ?? "ไม่ระบุชื่อ"}
                  {o.banned_at ? " (ระงับ)" : ""}
                </Link>
              ))}
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-lg font-semibold text-tx">บัญชีใหม่ที่ลงหลายคัน</h2>
      <p className="mt-1 text-sm text-mu">
        สมัครไม่ถึง {NEW_ACCOUNT_DAYS} วันแต่ลงตั้งแต่ {NEW_ACCOUNT_CARS} คัน เต็นท์รถที่เพิ่งสมัครก็เป็นแบบนี้ได้
        ดูประกอบกับข้อมูลอื่นก่อน
      </p>
      {newSellers.length === 0 ? (
        <div className="mt-3">
          <Empty>ไม่พบ</Empty>
        </div>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {newSellers.map((x) => (
            <li key={x.id}>
              <Link href={`/admin/cars?seller=${x.id}`} className="chip inline-block rounded-full px-3 py-1.5 text-sm font-medium">
                {x.seller?.display_name ?? "ไม่ระบุชื่อ"} · {x.count} คัน
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Count({ label, value, weak }: { label: string; value: number; weak?: boolean }) {
  return (
    <div className="rounded-2xl border border-ln bg-card p-4">
      <p className="text-xs text-mu">{label}</p>
      <p className={`mt-1 font-display text-2xl font-bold ${value > 0 && !weak ? "text-ac2 dark:text-ac" : "text-tx"}`}>
        {formatNumber(value)}
      </p>
    </div>
  );
}
