import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaManager } from "@/components/PwaManager";
import { PinGate } from "@/components/PinGate";
import { BottomNav } from "@/components/BottomNav";

export const metadata: Metadata = {
  title: "일상 일본어 · My JP Anki",
  description: "텔레그램으로 수집하고 FSRS 망각 곡선으로 복습하는 개인 일본어 단어장",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "일상 일본어",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0f172a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body className="min-h-dvh bg-slate-950 text-slate-100 antialiased">
        <PwaManager />
        <PinGate>
          <main className="mx-auto min-h-dvh max-w-lg px-4 pb-24 pt-5">
            {children}
          </main>
          <BottomNav />
        </PinGate>
      </body>
    </html>
  );
}
