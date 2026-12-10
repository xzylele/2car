import type { Metadata } from "next";
import { TabNav } from "@/components/tab-nav";

export const metadata: Metadata = { title: { default: "แอดมิน", template: "%s · แอดมิน | 2car" }, robots: { index: false } };

const TABS = [
  { href: "/admin/overview", label: "ภาพรวม" },
  { href: "/admin", label: "รายงาน", exact: true },
  { href: "/admin/chats", label: "รายงานแชท" },
  { href: "/admin/risk", label: "น่าสงสัย" },
  { href: "/admin/reviews", label: "รีวิว" },
  { href: "/admin/contact", label: "ข้อความติดต่อ" },
  { href: "/admin/featured", label: "ประกาศเด่น" },
  { href: "/admin/cars", label: "ประกาศทั้งหมด" },
  { href: "/admin/users", label: "ผู้ใช้" },
];

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <TabNav tabs={TABS} label="เมนูแอดมิน" />
      {children}
    </>
  );
}
