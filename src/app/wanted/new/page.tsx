import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth";
import { getBrands } from "@/lib/cars";
import { WantedForm } from "../wanted-form";

export const metadata: Metadata = { title: "ลงประกาศขอซื้อรถ", robots: { index: false } };

const thisYear = () => new Date().getFullYear();

export default function NewWantedPage() {
  return (
    <>
      <PageHeader eyebrow="ขอซื้อ" title="ลงประกาศขอซื้อรถ">
        บอกรุ่นที่อยากได้และงบ ผู้ขายที่มีรถตรงจะเสนอรถมาให้ทางแชท ฟรี
      </PageHeader>
      <div className="mx-auto max-w-3xl px-4 py-8">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-sf" />}>
          <NewWanted />
        </Suspense>
      </div>
    </>
  );
}

async function NewWanted() {
  await requireUser("/wanted/new");
  const brands = await getBrands();
  return <WantedForm id={null} brands={brands} initial={{}} thisYear={thisYear()} />;
}
