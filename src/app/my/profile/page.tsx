import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "แก้ไขโปรไฟล์", robots: { index: false } };

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-tx">แก้ไขโปรไฟล์</h1>
      <p className="mt-1 text-mu">ข้อมูลนี้ใช้กับทุกประกาศของคุณ แก้ครั้งเดียวเปลี่ยนทุกประกาศ</p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-[28rem] animate-pulse rounded-3xl bg-sf" />}>
          <ProfileContent />
        </Suspense>
      </div>
    </div>
  );
}

async function ProfileContent() {
  const { supabase, user } = await requireUser("/my/profile");
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, phone, line_id, province")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Supabase ${error.code}: ${error.message}`);

  return (
    <ProfileForm
      userId={user.id}
      email={user.email ?? ""}
      values={{
        display_name: data?.display_name ?? "",
        phone: data?.phone ?? "",
        line_id: data?.line_id ?? "",
        province: data?.province ?? "",
      }}
    />
  );
}
