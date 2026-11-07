"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/** A thin strip while the phone has no internet: pages are the copies saved on the phone. */
export default function OfflineBanner() {
  const [off, setOff] = useState(false);
  useEffect(() => {
    const read = () => setOff(navigator.onLine === false);
    read();
    window.addEventListener("online", read);
    window.addEventListener("offline", read);
    return () => {
      window.removeEventListener("online", read);
      window.removeEventListener("offline", read);
    };
  }, []);
  if (!off) return null;
  return (
    <div className="sticky top-0 z-[60] flex items-center justify-center gap-2 bg-[#3b3b3b] px-3 py-1.5 text-[12px] font-semibold text-white" style={{ paddingTop: "max(6px, env(safe-area-inset-top))" }}>
      <WifiOff size={14} /> No internet · showing saved pages · scoring still works
    </div>
  );
}
