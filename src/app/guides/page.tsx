import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import type { BodyType } from "@/lib/cars";
import { GUIDES, guideHref } from "@/lib/guides";

export const metadata: Metadata = {
  title: "คู่มือซื้อรถมือสอง แยกตามรุ่น",
  description:
    "คู่มือซื้อรถมือสองรุ่นยอดนิยมในไทย ปีไหนน่าซื้อ ข้อดีข้อเสีย ราคามือสองแยกตามปี และเช็กลิสต์ก่อนซื้อ ทั้งอีโคคาร์ กระบะ SUV และรถไฟฟ้า",
  alternates: { canonical: "/guides" },
};

const GROUPS: { title: string; bodies: BodyType[]; ev?: boolean }[] = [
  { title: "รถเก๋ง อีโคคาร์ และแฮตช์แบ็ก", bodies: ["sedan", "hatchback", "coupe"] },
  { title: "กระบะ", bodies: ["pickup"] },
  { title: "SUV / PPV และรถครอบครัว", bodies: ["suv", "van", "other"] },
  { title: "รถไฟฟ้า (EV)", bodies: [], ev: true },
];

export default function GuidesPage() {
  return (
    <>
      <PageHeader eyebrow="คู่มือ" title="คู่มือซื้อรถมือสองแยกตามรุ่น">
        รู้ก่อนซื้อ ปีไหนน่าซื้อ ต้องเช็กอะไร และราคาตลาดจริงจากประกาศบน 2car
      </PageHeader>
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-10">
        {GROUPS.map((group) => {
          const list = GUIDES.filter((g) => (group.ev ? g.fuel === "ev" : g.fuel !== "ev" && group.bodies.includes(g.body)));
          if (list.length === 0) return null;
          return (
            <section key={group.title}>
              <h2 className="text-xl font-bold text-tx">{group.title}</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((g) => (
                  <li key={guideHref(g)}>
                    <Link href={guideHref(g)} className="lift flex h-full flex-col rounded-3xl border border-ln bg-card p-5 hover:border-ac">
                      <span className="text-xs font-semibold text-mu">{g.segment}</span>
                      <span className="mt-1 text-lg font-bold text-tx">
                        {g.brandName} {g.name}
                      </span>
                      <span className="mt-1 line-clamp-2 text-sm text-mu">{g.intro}</span>
                      <span className="mt-auto pt-3 text-sm font-semibold text-ac2 dark:text-ac">อ่านคู่มือ →</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
