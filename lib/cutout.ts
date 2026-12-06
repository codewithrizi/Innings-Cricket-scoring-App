"use client";

/**
 * Background removal on the phone itself (Google MediaPipe selfie segmentation, Apache-2.0).
 * Model + wasm are served from /mediapipe and only downloaded the first time it's used.
 */
type Seg = {
  setOptions(o: { modelSelection: number; selfieMode?: boolean }): void;
  onResults(cb: (r: { segmentationMask: CanvasImageSource }) => void): void;
  send(i: { image: CanvasImageSource }): Promise<void>;
  initialize(): Promise<void>;
};

let segP: Promise<Seg> | null = null;
let queue: Promise<unknown> = Promise.resolve();

function loadSeg(): Promise<Seg> {
  if (segP) return segP;
  segP = new Promise<Seg>((resolve, reject) => {
    const done = async () => {
      try {
        const Ctor = (window as unknown as { SelfieSegmentation: new (o: { locateFile: (f: string) => string }) => Seg }).SelfieSegmentation;
        const s = new Ctor({ locateFile: (f) => `/mediapipe/${f}` });
        s.setOptions({ modelSelection: 0, selfieMode: false });
        await s.initialize();
        resolve(s);
      } catch (e) {
        reject(e);
      }
    };
    if ((window as unknown as { SelfieSegmentation?: unknown }).SelfieSegmentation) return void done();
    const el = document.createElement("script");
    el.src = "/mediapipe/selfie_segmentation.js";
    el.crossOrigin = "anonymous";
    el.onload = done;
    el.onerror = () => reject(new Error("Could not load background remover"));
    document.head.appendChild(el);
  });
  segP.catch(() => (segP = null));
  return segP;
}

/** Returns a canvas with only the person (transparent background). */
export function cutout(img: HTMLImageElement | HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const job = queue.then(async () => {
    const seg = await loadSeg();
    const w = img.width, h = img.height;
    const mask = await new Promise<CanvasImageSource>((resolve) => {
      seg.onResults((r) => resolve(r.segmentationMask));
      void seg.send({ image: img });
    });
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(mask, 0, 0, w, h);
    ctx.globalCompositeOperation = "source-in";
    ctx.drawImage(img, 0, 0, w, h);
    return c;
  });
  queue = job.catch(() => undefined);
  return job;
}

/** Cut-out as a small transparent image (WebP, PNG if the phone can't make WebP). */
export async function cutoutDataUrl(img: HTMLImageElement | HTMLCanvasElement): Promise<string | null> {
  const c = await cutout(img);
  const k = Math.min(1, 1080 / Math.max(c.width, c.height)); // poster resolution: 512 pixelated on POTM / squad posters
  const o = document.createElement("canvas");
  o.width = Math.round(c.width * k);
  o.height = Math.round(c.height * k);
  o.getContext("2d")!.drawImage(c, 0, 0, o.width, o.height);
  const webp = o.toDataURL("image/webp", 0.85);
  return webp.startsWith("data:image/webp") ? webp : o.toDataURL("image/png");
}
