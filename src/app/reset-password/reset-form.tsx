"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { NewPasswordForm } from "@/components/new-password-form";
import { createClient } from "@/lib/supabase/client";

// Reached from the email link via /auth/callback, which has already signed the user in.
export function ResetForm() {
  const router = useRouter();
  const [state, setState] = useState<"checking" | "ready" | "expired">("checking");

  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => setState(data.user ? "ready" : "expired"));
  }, []);

  if (state === "checking") return <div className="h-64 animate-pulse rounded-2xl bg-sf" />;

  if (state === "expired") {
    return (
      <div className="text-center">
        <h1 className="text-xl font-bold">ลิงก์หมดอายุหรือใช้ไปแล้ว</h1>
        <p className="mt-2 text-sm text-mu">ลิงก์ตั้งรหัสผ่านใหม่ใช้ได้ครั้งเดียวภายใน 1 ชั่วโมง กรุณาขอลิงก์ใหม่</p>
        <Link href="/forgot-password" className="btn mt-6 inline-block rounded-full bg-ac px-6 py-2.5 font-semibold text-on">
          ขอลิงก์ใหม่
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-bold">ตั้งรหัสผ่านใหม่</h1>
      <p className="mb-6 mt-1 text-sm text-mu">ตั้งรหัสผ่านใหม่สำหรับบัญชีของคุณ</p>
      <NewPasswordForm
        submitLabel="บันทึกรหัสผ่านใหม่"
        onDone={() => {
          setTimeout(() => {
            router.replace("/my/cars");
            router.refresh();
          }, 1200);
        }}
      />
    </>
  );
}
