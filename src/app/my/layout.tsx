import { TabNav } from "@/components/tab-nav";

const TABS = [
  { href: "/my/cars", label: "ประกาศของฉัน" },
  { href: "/my/favorites", label: "รถที่ชอบ" },
  { href: "/my/bids", label: "ประมูล" },
  { href: "/my/searches", label: "การค้นหาที่บันทึก" },
  { href: "/my/wanted", label: "ขอซื้อ" },
  { href: "/my/appointments", label: "นัดหมาย" },
  { href: "/my/reviews", label: "รีวิว" },
  { href: "/my/profile", label: "โปรไฟล์" },
];

export default function MyLayout({ children }: LayoutProps<"/my">) {
  return (
    <>
      <TabNav tabs={TABS} label="เมนูบัญชี" />
      {children}
    </>
  );
}
