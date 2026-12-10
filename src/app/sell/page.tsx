import type { Metadata } from "next";
import { Suspense } from "react";
import { BannedNotice } from "@/components/banned-notice";
import { CarForm } from "@/components/car-form";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth";
import { CONTACT_EMBED, flattenContact, getBrands, isDemoMode } from "@/lib/cars";

export const metadata: Metadata = { title: "ลงขายรถ" };

const steps = [
  { title: "กรอกข้อมูลรถ", text: "ยี่ห้อ รุ่น ปี ไมล์ ราคา และจังหวัด" },
  { title: "ใส่รูปรถ", text: "สูงสุด 20 รูป ระบบย่อขนาดให้อัตโนมัติ" },
  { title: "ผู้ซื้อทักหาคุณ", text: "ผ่าน LINE หรือโทรตรง ไม่มีคนกลาง" },
];

export default function SellPage() {
  return (
    <>
      <PageHeader eyebrow="ลงประกาศฟรี" title="ขายรถกับ 2car">
        ประกาศขึ้นบนเว็บทันทีหลังกดลงประกาศ แก้ไขหรือปิดการขายได้ตลอดเวลา
      </PageHeader>

      <div className="mx-auto max-w-3xl px-4 py-8">
        <ol className="mb-8 grid gap-3 sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-3 rounded-3xl border border-ln bg-card p-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ac font-display font-bold text-on">
                {i + 1}
              </span>
              <span>
                <span className="block font-semibold text-tx">{s.title}</span>
                <span className="text-sm text-mu">{s.text}</span>
              </span>
            </li>
          ))}
        </ol>
        {isDemoMode ? (
          <p className="rounded-xl bg-amber-500/15 p-4 text-sm text-amber-900 dark:text-amber-200">
            ต้องเชื่อม Supabase ก่อนจึงจะลงขายรถได้
          </p>
        ) : (
          <Suspense fallback={<div className="h-[40rem] animate-pulse rounded-3xl bg-sf" />}>
            <SellForm />
          </Suspense>
        )}
      </div>
    </>
  );
}

async function SellForm() {
  const { supabase, user } = await requireUser("/sell");
  const [brands, { data: profile }] = await Promise.all([
    getBrands(),
    // "*" includes banned_at once the moderation migration is applied.
    supabase.from("profiles").select(`*, ${CONTACT_EMBED}`).eq("id", user.id).maybeSingle(),
  ]);

  if (profile?.banned_at) return <BannedNotice reason={profile.banned_reason} />;

  return (
    <CarForm
      userId={user.id}
      brands={brands}
      profile={profile ? flattenContact<{ display_name: string | null; contact?: null }>(profile) : { display_name: null, phone: null, line_id: null }}
    />
  );
}
