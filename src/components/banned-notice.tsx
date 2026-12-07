export function BannedNotice({ reason }: { reason?: string | null }) {
  return (
    <div role="alert" className="rounded-3xl border border-red-500/30 bg-red-500/10 p-6 text-red-700 dark:text-red-300">
      <p className="font-semibold">บัญชีของคุณถูกระงับการลงประกาศ</p>
      <p className="mt-1 text-sm">
        เหตุผล: {reason ?? "ละเมิดกฎการใช้งาน"} หากคิดว่าเป็นความผิดพลาด กรุณาติดต่อทีมงาน
      </p>
    </div>
  );
}
