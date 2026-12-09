import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { PwaManager } from "@/components/PwaManager";
import { PinGate } from "@/components/PinGate";
import { BottomNav } from "@/components/BottomNav";

export const metadata: Metadata = {
  title: "일상 일본어 · My JP Anki",
  description: "텔레그램으로 수집하고 FSRS 망각 곡선으로 복습하는 개인 일본어 단어장",
  authors: [{ name: "uoosnn" }],
  creator: "uoosnn",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

const THEME_INIT_SCRIPT = `(function(){try{var raw=localStorage.getItem('jp-anki-settings-v1');var pref=raw?(JSON.parse(raw).theme||'system'):'system';var dark=pref==='dark'||(pref==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(dark)document.documentElement.classList.add('dark');}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-slate-50 text-slate-900 antialiased transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
        <ThemeProvider />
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
