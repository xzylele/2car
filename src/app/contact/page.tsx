import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getUser } from "@/lib/auth";
import { CONTACT_TOPICS, type ContactTopic } from "@/lib/contact";
import { createClient } from "@/lib/supabase/server";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "ติดต่อเรา",
  description: "สอบถาม แจ้งปัญหา แจ้งการโกง หรือใช้สิทธิ์เรื่องข้อมูลส่วนบุคคลกับทีมงาน 2car",
  alternates: { canonical: "/contact" },
};

const SHORTCUTS = [
  { icon: "🚩", title: "เจอประกาศน่าสงสัย", text: "กด “รายงานประกาศ” ที่ท้ายหน้ารถคันนั้น ทีมงานเห็นทันที" },
  { icon: "💬", title: "ถูกคุกคามในแชท", text: "กด “รายงาน” หรือ “บล็อก” ที่หัวห้องแชท" },
  { icon: "🔐", title: "ลบบัญชี / ขอข้อมูลของฉัน", text: "ทำเองได้ทันทีที่หน้าโปรไฟล์ หัวข้อ “ความเป็นส่วนตัว”", href: "/my/profile#privacy" },
];

export default function ContactPage({ searchParams }: PageProps<"/contact">) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <p className="text-sm font-semibold text-ac2 dark:text-ac">ติดต่อเรา</p>
      <h1 className="mt-1 font-display text-3xl font-bold text-tx">มีอะไรให้ทีมงานช่วย?</h1>
      <p className="mt-2 text-mu">ส่งข้อความถึงทีมงาน 2car แล้วเราจะตอบกลับทางอีเมล</p>

      <ul className="mt-6 grid gap-3 sm:grid-cols-3">
        {SHORTCUTS.map((s) => {
          const body = (
            <>
              <span className="text-2xl" aria-hidden>
                {s.icon}
              </span>
              <p className="mt-2 font-semibold text-tx">{s.title}</p>
              <p className="mt-1 text-sm text-mu">{s.text}</p>
            </>
          );
          return (
            <li key={s.title}>
              {s.href ? (
                <Link href={s.href} className="lift block h-full rounded-3xl border border-ln bg-card p-4">
                  {body}
                </Link>
              ) : (
                <div className="h-full rounded-3xl border border-ln bg-sf p-4">{body}</div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-8">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-sf" />}>
          <Form searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/contact">["searchParams"] }) {
  const [sp, user] = await Promise.all([searchParams, getUser()]);
  const topic = typeof sp.topic === "string" && sp.topic in CONTACT_TOPICS ? (sp.topic as ContactTopic) : undefined;
  let name = "";
  if (user) {
    const supabase = await createClient();
    const { data } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
    name = (data?.display_name as string | null)?.trim() ?? "";
  }
  return <ContactForm name={name} email={user?.email ?? ""} topic={topic} />;
}
