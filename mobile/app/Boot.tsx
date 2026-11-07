"use client";

import "../lib/boot";
import { useEffect } from "react";

/** Hides the native splash once the first screen has drawn (the screens are on the phone, so this is instant). */
export default function Boot() {
  useEffect(() => {
    void import("@capacitor/splash-screen").then(({ SplashScreen }) => SplashScreen.hide()).catch(() => undefined);
  }, []);
  return null;
}
