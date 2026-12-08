export const NAV_ITEMS = [
  { href: "/cars", label: "ค้นหารถ" },
  { href: "/brands", label: "ยี่ห้อรถ" },
  { href: "/estimate", label: "ประเมินราคา" },
  { href: "/loan", label: "คำนวณค่างวด" },
  { href: "/cost", label: "ค่าใช้รถ" },
  { href: "/sell", label: "ขายรถ" },
];

/** Pages with their own bar at the bottom on phones (contact bar, chat composer): no tab bar there. */
export function hidesTabBar(pathname: string) {
  return /^\/(cars|messages)\/[^/]+$/.test(pathname);
}
