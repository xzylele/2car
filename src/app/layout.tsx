import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai } from "next/font/google";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { SetupNotice } from "@/components/setup-notice";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const plexThai = IBM_Plex_Sans_Thai({
  variable: "--font-plex-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  openGraph: { siteName: SITE_NAME, locale: "th_TH" },
  title: {
    default: "2car — ซื้อขายรถมือสอง",
    template: "%s | 2car",
  },
  description: "ค้นหารถมือสองคุณภาพดี เลือกตามยี่ห้อ รุ่น ราคา ปี และจังหวัด พร้อมคำนวณค่างวด",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${plexThai.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-zinc-50">
        <SiteHeader />
        <SetupNotice />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
