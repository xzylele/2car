import Link from "next/link";
import { startChat } from "@/app/messages/actions";
import { getUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/cars";
import { ChatSubmit } from "./chat-submit";

/** "Chat with seller" on a car page (async: wrap in Suspense). The seller sees a link to their inbox instead. */
export async function ChatButton({
  carId,
  sellerId,
  variant = "full",
}: {
  carId: string;
  sellerId: string;
  variant?: "full" | "icon";
}) {
  if (isDemoMode) return null;
  const user = await getUser();

  if (user?.id === sellerId) {
    if (variant === "icon") return null;
    return (
      <Link
        href="/messages"
        className="flex items-center justify-center gap-2 rounded-xl border border-ln px-4 py-2.5 font-medium hover:bg-sf"
      >
        ดูข้อความจากผู้ซื้อ
      </Link>
    );
  }

  return (
    <form action={startChat.bind(null, carId)}>
      <ChatSubmit variant={variant} />
    </form>
  );
}
