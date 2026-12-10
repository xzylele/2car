import { Notice } from "./notice";

export function BannedNotice({ reason }: { reason?: string | null }) {
  return (
    <Notice tone="danger" icon="alert" title="บัญชีของคุณถูกระงับการลงประกาศ">
      เหตุผล: {reason ?? "ละเมิดกฎการใช้งาน"} หากคิดว่าเป็นความผิดพลาด กรุณาติดต่อทีมงาน
    </Notice>
  );
}
