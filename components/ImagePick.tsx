"use client";

import { useRef } from "react";
import { Camera } from "lucide-react";

/** Resize a picked photo in the browser (max 384px JPEG) before it is uploaded. */
async function toSmallDataUrl(file: File, max = 384): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export default function ImagePick({ value, onChange, size = 56, label, round = true }: { value: string | null; onChange: (v: string | null) => void; size?: number; label: string; round?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <button
      type="button"
      onClick={() => input.current?.click()}
      aria-label={label}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-dashed border-black/20 bg-canvas text-steel-500 ${round ? "rounded-full" : "rounded-2xl"}`}
      style={{ width: size, height: size }}
    >
      {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <Camera size={size * 0.38} />}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) onChange(await toSmallDataUrl(f));
          e.target.value = "";
        }}
      />
    </button>
  );
}
