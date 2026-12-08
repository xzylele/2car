import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth";
import { getBrands } from "@/lib/cars";
import { WantedForm } from "../../wanted-form";

export const metadata: Metadata = { title: "แก้ไขประกาศขอซื้อ", robots: { index: false } };

const thisYear = () => new Date().getFullYear();

export default function EditWantedPage({ params }: PageProps<"/wanted/[id]/edit">) {
  return (
    <>
      <PageHeader eyebrow="ขอซื้อ" title="แก้ไขประกาศขอซื้อ" />
      <div className="mx-auto max-w-3xl px-4 py-8">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-sf" />}>
          <EditWanted params={params} />
        </Suspense>
      </div>
    </>
  );
}

async function EditWanted({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser(`/wanted/${id}/edit`);
  const [{ data }, brands] = await Promise.all([
    supabase.from("wanted_ads").select("*").eq("id", id).eq("user_id", user.id).maybeSingle(),
    getBrands(),
  ]);
  if (!data) notFound();
  const initial: Record<string, string> = {};
  for (const k of ["brand_id", "model", "body_type", "transmission", "fuel", "min_year", "max_year", "max_price", "max_mileage", "province", "note"]) {
    const v = (data as Record<string, unknown>)[k];
    initial[k] = v == null ? "" : String(v);
  }
  return <WantedForm id={id} brands={brands} initial={initial} thisYear={thisYear()} />;
}
