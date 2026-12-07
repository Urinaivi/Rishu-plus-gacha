import type { Metadata, Viewport } from "next";
import { Zen_Maru_Gothic, DotGothic16 } from "next/font/google";
import { HomeReturn } from "@/components/HomeReturn";
import { AuthGate } from "@/lib/supabase/auth";
import { CatalogProvider } from "@/lib/catalog";
import { ModeBanner } from "@/components/ModeBanner";
import "./globals.css";

const body = Zen_Maru_Gothic({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-body" });
const pixel = DotGothic16({ subsets: ["latin"], weight: "400", variable: "--font-pixel" });

export const metadata: Metadata = {
  title: "Risyu+ Gacha Lab",
  icons: { apple: "/apple-touch-icon.png" },
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#FFF8FA" };


export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className={`${body.variable} ${pixel.variable}`}>
      <body className="font-body">
        <div className="mx-auto max-w-md px-4 pb-8 pt-4 md:max-w-2xl">
          <ModeBanner />
          <AuthGate><CatalogProvider><HomeReturn />{children}</CatalogProvider></AuthGate>
        </div>
        </body>
    </html>
  );
}
