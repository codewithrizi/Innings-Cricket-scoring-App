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
        <SplashIntro />
        {/* Android draws the app under the status bar: keep content below it and paint the bar in the theme colour */}
        <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[55] bg-navy" style={{ height: "var(--safe-area-inset-top, 0px)" }} />
        <main className="mx-auto min-h-[100dvh] w-full max-w-md pb-[calc(96px+env(safe-area-inset-bottom))] pt-[var(--safe-area-inset-top,0px)]">{children}</main>
        <IOSBottomNav />
      </body>
    </html>
  );
}
