import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { NewPasswordForm } from "@/components/new-password-form";
import { PrivacySection } from "./privacy-section";
import { ProfileForm } from "./profile-form";
import { ShopSection } from "./shop-section";
import { SITE_URL } from "@/lib/site";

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
    // "*" so the page still works before 0003_avatars.sql adds avatar_path.
    .select("*, contact:profile_contacts(phone, line_id)")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Supabase ${error.code}: ${error.message}`);

  return (
    <>
    <ProfileForm
      userId={user.id}
      email={user.email ?? ""}
      avatarPath={(data?.avatar_path as string | null | undefined) ?? null}
      values={{
        display_name: data?.display_name ?? "",
        phone: data?.contact?.phone ?? "",
        line_id: data?.contact?.line_id ?? "",
        province: data?.province ?? "",
      }}
    />
    <ShopSection
      userId={user.id}
      siteHost={SITE_URL.replace(/^https?:\/\//, "")}
      bannerPath={(data?.shop_banner_path as string | null | undefined) ?? null}
      pin={data?.shop_lat != null && data?.shop_lng != null ? { lat: data.shop_lat, lng: data.shop_lng } : null}
      province={data?.province ?? null}
      values={{
        shop_slug: data?.shop_slug ?? "",
        shop_about: data?.shop_about ?? "",
        shop_hours: data?.shop_hours ?? "",
        shop_address: data?.shop_address ?? "",
      }}
    />
    <section className="mt-6 rounded-3xl border border-ln bg-card p-5 sm:p-6 lg:ml-[304px]">
      <h2 className="text-lg font-semibold text-tx">เปลี่ยนรหัสผ่าน</h2>
      <p className="mb-4 mt-1 text-sm text-mu">ตั้งรหัสผ่านใหม่สำหรับเข้าสู่ระบบด้วยอีเมล {user.email}</p>
      <div className="max-w-md">
        <NewPasswordForm submitLabel="เปลี่ยนรหัสผ่าน" />
      </div>
    </section>
    <PrivacySection email={user.email ?? ""} isAdmin={data?.role === "admin"} />
    </>
  );
}
