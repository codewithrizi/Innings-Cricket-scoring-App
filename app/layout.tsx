import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "./globals.css";
import IOSBottomNav from "@/components/IOSBottomNav";
import ContrastBoot from "@/components/ContrastBoot";
import SplashIntro from "@/components/SplashIntro";
import ErrorReporter from "@/components/ErrorReporter";
import AppAuthBridge from "@/components/AppAuthBridge";
import PushBridge from "@/components/PushBridge";
import SyncBridge from "@/components/SyncBridge";
import OfflineBanner from "@/components/OfflineBanner";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  title: { default: "Innings — Cricket Scoring", template: "%s · Innings" },
  description: "Broadcast-standard cricket scoring, live spectator streaming and tournament management. 100% free.",
  applicationName: "Innings",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Innings" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-180.png" },
};

export const viewport: Viewport = {
  themeColor: "#006A4E",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ContrastBoot />
      </head>
      <body className="font-sans">
        <ErrorReporter />
        <AppAuthBridge />
        <PushBridge />
        <SyncBridge />
        <OfflineBanner />
        <SplashIntro />
        {/* Status bar backdrop while scrolling (body padding keeps content below it) */}
        <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[55] bg-navy" style={{ height: "var(--top-inset)" }} />
        <main className="mx-auto min-h-[100dvh] w-full max-w-md pb-[calc(96px+env(safe-area-inset-bottom))]">{children}</main>
        <IOSBottomNav />
        <Analytics />
      </body>
    </html>
  );
}
