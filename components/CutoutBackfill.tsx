"use client";

import { useEffect } from "react";
import { cutoutDataUrl } from "@/lib/cutout";
import { loadImg } from "@/lib/poster-share";
import { saveMyCutout } from "@/app/player-actions";

/** Quietly makes the no-background copy of an existing profile photo, once. */
export default function CutoutBackfill({ photo }: { photo: string }) {
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      try {
        const img = await loadImg(photo);
        if (!img || !live) return;
        const cut = await cutoutDataUrl(img);
        if (cut && live) await saveMyCutout(photo, cut);
      } catch {
        /* try again next visit */
      }
    }, 1500);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [photo]);
  return null;
}
