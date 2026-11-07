import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "../../app/globals.css";
import "../lib/boot";
import Boot from "./Boot";
import ContrastBoot from "@/components/ContrastBoot";
import SyncBridge from "@/components/SyncBridge";
import OfflineBanner from "@/components/OfflineBanner";

export const metadata: Metadata = { title: "Innings" };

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
        <Boot />
        <SyncBridge />
        <OfflineBanner />
        <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[55] bg-navy" style={{ height: "var(--top-inset)" }} />
        <main className="mx-auto min-h-[100dvh] w-full max-w-md">{children}</main>
      </body>
    </html>
  );
}
