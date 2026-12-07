import type { Metadata, Viewport } from "next";
import { Anuphan, Prompt } from "next/font/google";
import { CompareBar } from "@/components/compare-bar";
import { MenuSheet, TabBar } from "@/components/mobile-nav";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { SetupNotice } from "@/components/setup-notice";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const body = Anuphan({
  variable: "--font-body",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600"],
});

const heading = Prompt({
  variable: "--font-heading",
  subsets: ["thai", "latin"],
  weight: ["500", "600", "700", "800"],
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

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0d0c" },
  ],
};

// Runs before first paint: saved choice, else the device setting. Avoids a light flash in dark mode.
const themeScript = `try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="th"
      data-theme="light"
      suppressHydrationWarning
      className={`${body.variable} ${heading.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        <SetupNotice />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        <CompareBar />
        <TabBar />
        <MenuSheet />
      </body>
    </html>
  );
}
