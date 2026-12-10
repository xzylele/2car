import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BannedNotice } from "@/components/banned-notice";
import { CarForm, type CarFormInitial } from "@/components/car-form";
import { requireUser } from "@/lib/auth";
import { CONTACT_EMBED, flattenContact, getBrands } from "@/lib/cars";

export const metadata: Metadata = { title: "แก้ไขประกาศ" };

export default function EditCarPage({ params }: PageProps<"/my/cars/[id]/edit">) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/my/cars" className="text-sm text-mu hover:text-ac2">
        ← ประกาศของฉัน
      </Link>
      <h1 className="mt-2 text-2xl font-bold">แก้ไขประกาศ</h1>
      <div className="mt-6">
        <Suspense fallback={<div className="h-[40rem] animate-pulse rounded-2xl bg-sf" />}>
          <EditForm params={params} />
        </Suspense>
      </div>
    </div>
  );
}

async function EditForm({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser(`/my/cars/${id}/edit`);

  const [brands, carRes, profileRes] = await Promise.all([
    getBrands(),
    supabase
      .from("cars")
      .select(
        "id, brand_id, model, sub_model, year, price, mileage, transmission, fuel, body_type, color, province, description, car_images(id, storage_path, sort_order)",
      )
      .eq("id", id)
      .eq("seller_id", user.id)
      .maybeSingle(),
    // "*" includes banned_at once the moderation migration is applied.
    supabase.from("profiles").select(`*, ${CONTACT_EMBED}`).eq("id", user.id).maybeSingle(),
  ]);

  if (!carRes.data) notFound();
  if (profileRes.data?.banned_at) return <BannedNotice reason={profileRes.data.banned_reason} />;

  return (
    <CarForm
      userId={user.id}
      brands={brands}
      initial={carRes.data as unknown as CarFormInitial}
      profile={profileRes.data ? flattenContact<{ display_name: string | null; contact?: null }>(profileRes.data) : { display_name: null, phone: null, line_id: null }}
    />
  );
}
