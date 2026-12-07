"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup";

const errorText: Record<string, string> = {
  "Invalid login credentials": "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
  "Email not confirmed": "ยังไม่ได้ยืนยันอีเมล กรุณากดลิงก์ในอีเมลที่เราส่งไปก่อน",
  "User already registered": "อีเมลนี้สมัครไว้แล้ว ลองเข้าสู่ระบบแทน",
};

function translate(message: string) {
  if (errorText[message]) return errorText[message];
  if (/rate limit/i.test(message)) return "ส่งอีเมลบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่";
  if (/at least 6/i.test(message)) return "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร";
  return message;
}

const input =
  "w-full rounded-xl border border-ln bg-card px-3.5 py-2.5 text-sm focus:border-ac focus:outline-none focus:ring-2 focus:ring-ac/25";

export function LoginForm({
  next,
  callbackError,
  googleEnabled,
}: {
  next: string;
  callbackError: boolean;
  googleEnabled: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(callbackError ? "ลิงก์ยืนยันหมดอายุหรือไม่ถูกต้อง กรุณาลองใหม่" : "");
  const [sentTo, setSentTo] = useState("");

  const callbackUrl = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    const name = String(form.get("name") ?? "").trim();

    setBusy(true);
    setError("");
    const supabase = createClient();

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(translate(error.message));
        setBusy(false);
        return;
      }
      router.replace(next);
      router.refresh();
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: callbackUrl(), data: { full_name: name || undefined } },
    });
    setBusy(false);
    if (error) {
      setError(translate(error.message));
      return;
    }
    if (data.session) {
      // Email confirmation is turned off in Supabase: signed in right away.
      router.replace(next);
      router.refresh();
      return;
    }
    setSentTo(email);
  }

  async function signInWithGoogle() {
    setBusy(true);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) {
      setError(translate(error.message));
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <div className="text-center">
        <h1 className="text-xl font-bold">ตรวจสอบอีเมลของคุณ</h1>
        <p className="mt-3 text-sm text-mu">
          เราส่งลิงก์ยืนยันไปที่ <strong>{sentTo}</strong> แล้ว กดลิงก์ในอีเมลเพื่อเปิดใช้งานบัญชี
          (ถ้าไม่เห็น ลองดูในโฟลเดอร์ Spam)
        </p>
        <button
          type="button"
          onClick={() => {
            setSentTo("");
            setMode("signin");
          }}
          className="mt-6 text-sm font-medium text-ac2 hover:underline"
        >
          กลับไปหน้าเข้าสู่ระบบ
        </button>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-bold">{mode === "signin" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}</h1>
      <p className="mt-1 text-sm text-mu">
        {mode === "signin" ? "เข้าสู่ระบบเพื่อลงขายและจัดการประกาศของคุณ" : "สมัครฟรี ลงขายรถได้ทันที"}
      </p>

      {googleEnabled && (
        <>
          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={busy}
            className="mt-6 w-full rounded-xl border border-ln px-4 py-2.5 text-sm font-medium hover:bg-sf disabled:opacity-60"
          >
            ดำเนินการต่อด้วย Google
          </button>
          <div className="my-5 flex items-center gap-3 text-xs text-mu">
            <span className="h-px flex-1 bg-ln" /> หรือ <span className="h-px flex-1 bg-ln" />
          </div>
        </>
      )}

      <form onSubmit={onSubmit} className={`${googleEnabled ? "" : "mt-6"} space-y-3`}>
        {mode === "signup" && (
          <label className="block text-sm font-medium text-tx">
            ชื่อที่แสดง
            <input name="name" autoComplete="name" placeholder="เช่น สมชาย หรือ ชื่อเต็นท์รถ" className={`${input} mt-1`} />
          </label>
        )}
        <label className="block text-sm font-medium text-tx">
          อีเมล
          <input name="email" type="email" required autoComplete="email" className={`${input} mt-1`} />
        </label>
        <label className="block text-sm font-medium text-tx">
          รหัสผ่าน
          <input
            name="password"
            type="password"
            required
            minLength={6}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            className={`${input} mt-1`}
          />
        </label>
        {mode === "signin" && (
          <p className="-mt-1 text-right">
            <Link href="/forgot-password" className="text-sm font-medium text-ac2 hover:underline">
              ลืมรหัสผ่าน?
            </Link>
          </p>
        )}

        {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-ac px-4 py-2.5 font-medium text-on hover:brightness-105 disabled:opacity-60"
        >
          {busy ? "กำลังดำเนินการ..." : mode === "signin" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}
        </button>
        <p className="text-center text-xs leading-5 text-mu">
          การ{mode === "signin" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}ถือว่าคุณยอมรับ{" "}
          <a href="/terms" target="_blank" className="underline hover:text-tx">
            ข้อตกลงการใช้งาน
          </a>{" "}
          และ{" "}
          <a href="/privacy" target="_blank" className="underline hover:text-tx">
            นโยบายความเป็นส่วนตัว
          </a>
        </p>
      </form>

      <p className="mt-5 text-center text-sm text-mu">
        {mode === "signin" ? "ยังไม่มีบัญชี? " : "มีบัญชีแล้ว? "}
        <button
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError("");
          }}
          className="font-medium text-ac2 hover:underline"
        >
          {mode === "signin" ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}
        </button>
      </p>
    </>
  );
}
