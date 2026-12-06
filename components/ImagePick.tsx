"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, RotateCw, X } from "lucide-react";
import { cutoutDataUrl } from "@/lib/cutout";

const OUT = 1080; // saved photo size (square JPEG). Posters are 1080 wide; a 512 photo had to be blown up 2x and looked blurry

/**
 * Pick a photo, then move / zoom / rotate it inside a square frame before it is saved.
 * With `onCut`, a copy without the background is also made on the phone (for posters).
 */
export default function ImagePick({ value, onChange, size = 56, label, round = true, onCut }: { value: string | null; onChange: (v: string | null) => void; size?: number; label: string; round?: boolean; onCut?: (cut: Promise<string | null>) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [img, setImg] = useState<ImageBitmap | null>(null);
  return (
    <>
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
            e.target.value = "";
            if (!f) return;
            try {
              setImg(await createImageBitmap(f, { imageOrientation: "from-image" }));
            } catch {
              /* not an image */
            }
          }}
        />
      </button>
      {img && (
        <CropSheet
          img={img}
          round={round}
          onCancel={() => setImg(null)}
          onDone={(url, canvas) => {
            setImg(null);
            onChange(url);
            if (onCut) onCut(cutoutDataUrl(canvas).catch(() => null));
          }}
        />
      )}
    </>
  );
}

function CropSheet({ img, round, onCancel, onDone }: { img: ImageBitmap; round: boolean; onCancel: () => void; onDone: (url: string, canvas: HTMLCanvasElement) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState(300);
  const [rot, setRot] = useState(0); // quarter turns
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);

  useEffect(() => {
    const measure = () => setFrame(Math.min(window.innerWidth - 48, 380));
    measure();
    window.addEventListener("resize", measure);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("resize", measure);
      document.body.style.overflow = prev;
    };
  }, []);

  const sideways = rot % 2 === 1;
  const iw = sideways ? img.height : img.width;
  const ih = sideways ? img.width : img.height;
  const cover = Math.max(frame / iw, frame / ih); // image fills the frame at zoom 1
  const scale = cover * zoom;
  // Keep the frame always covered by the photo
  const limit = (p: { x: number; y: number }, z = zoom) => {
    const mx = Math.max(0, (iw * cover * z - frame) / 2);
    const my = Math.max(0, (ih * cover * z - frame) / 2);
    return { x: Math.max(-mx, Math.min(mx, p.x)), y: Math.max(-my, Math.min(my, p.y)) };
  };

  const setZoomTo = (z: number) => {
    const nz = Math.max(1, Math.min(5, z));
    setZoom(nz);
    setPos((p) => limit(p, nz));
  };

  const save = () => {
    const c = document.createElement("canvas");
    c.width = c.height = OUT;
    const ctx = c.getContext("2d")!;
    const k = OUT / frame;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, OUT, OUT);
    ctx.translate(OUT / 2 + pos.x * k, OUT / 2 + pos.y * k);
    ctx.rotate((rot * Math.PI) / 2);
    const s = scale * k;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (-img.width * s) / 2, (-img.height * s) / 2, img.width * s, img.height * s);
    onDone(c.toDataURL("image/jpeg", 0.9), c);
  };

  // Preview: draw the bitmap into a canvas once (ImageBitmap can't go straight into <img>)
  const [src, setSrc] = useState<string>("");
  useEffect(() => {
    const c = document.createElement("canvas");
    const m = Math.min(1, 1600 / Math.max(img.width, img.height));
    c.width = Math.round(img.width * m);
    c.height = Math.round(img.height * m);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    setSrc(c.toDataURL("image/jpeg", 0.9));
  }, [img]);

  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col bg-black text-white" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="flex items-center justify-between px-4 py-3">
        <button type="button" onClick={onCancel} aria-label="Cancel" className="rounded-full p-2 active:bg-white/10">
          <X size={22} />
        </button>
        <p className="text-[16px] font-semibold">Move and zoom</p>
        <button type="button" onClick={save} className="rounded-full bg-[#16A34A] px-5 py-2 text-[15px] font-bold">
          Use photo
        </button>
      </div>

      <div className="flex flex-1 items-center justify-center">
        <div
          ref={box}
          className="relative touch-none overflow-hidden"
          style={{ width: frame, height: frame }}
          onPointerDown={(e) => {
            (e.target as Element).setPointerCapture?.(e.pointerId);
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pointers.current.size === 2) {
              const [a, b] = [...pointers.current.values()];
              pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom };
            }
          }}
          onPointerMove={(e) => {
            const prev = pointers.current.get(e.pointerId);
            if (!prev) return;
            const cur = { x: e.clientX, y: e.clientY };
            pointers.current.set(e.pointerId, cur);
            if (pointers.current.size === 2 && pinch.current) {
              const [a, b] = [...pointers.current.values()];
              setZoomTo((pinch.current.z * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.current.d);
            } else if (pointers.current.size === 1) {
              setPos((p) => limit({ x: p.x + cur.x - prev.x, y: p.y + cur.y - prev.y }));
            }
          }}
          onPointerUp={(e) => {
            pointers.current.delete(e.pointerId);
            if (pointers.current.size < 2) pinch.current = null;
          }}
          onPointerCancel={(e) => {
            pointers.current.delete(e.pointerId);
            pinch.current = null;
          }}
          onWheel={(e) => setZoomTo(zoom * (e.deltaY < 0 ? 1.08 : 0.93))}
        >
          {src && (
            <img
              src={src}
              alt=""
              draggable={false}
              className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none"
              style={{ width: img.width * scale, height: img.height * scale, transform: `translate(-50%, -50%) translate(${pos.x}px, ${pos.y}px) rotate(${rot * 90}deg)` }}
            />
          )}
          <div className={`pointer-events-none absolute inset-0 ${round ? "rounded-full" : "rounded-2xl"}`} style={{ boxShadow: "0 0 0 9999px rgba(0,0,0,.55)", outline: "2px solid rgba(255,255,255,.9)" }} />
        </div>
      </div>

      <div className="flex items-center gap-4 px-6 pb-6 pt-3">
        <input type="range" min={1} max={5} step={0.01} value={zoom} onChange={(e) => setZoomTo(Number(e.target.value))} aria-label="Zoom" className="flex-1 accent-[#16A34A]" />
        <button
          type="button"
          aria-label="Rotate"
          onClick={() => {
            setRot((r) => (r + 1) % 4);
            setZoom(1);
            setPos({ x: 0, y: 0 });
          }}
          className="rounded-full bg-white/10 p-3 active:bg-white/20"
        >
          <RotateCw size={20} />
        </button>
      </div>
      <p className="pb-4 text-center text-[13px] text-white/60">Drag to move · pinch or slide to zoom</p>
    </div>,
    document.body,
  );
}
