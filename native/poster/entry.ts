/**
 * Poster engine for the native app. Runs inside an offline page (WebView) and uses the website's
 * own canvas drawing code, so every poster design looks exactly the same as before.
 *
 * App → page:  { id, kind, data, design, size }   (images as { $img: url }, glyph as { $glyph: true })
 * Page → app:  { id, ok: true, dataUrl } | { id, ok: false, error }  and once { meta } with design lists.
 */
import { drawPoster, POSTER_DESIGNS } from "../../lib/poster-draw";
import { drawEvent, TEMPLATES } from "../../lib/poster-studio";
import { drawAward, AWARD_SIZES, AWARD_TEMPLATES } from "../../lib/poster-awards";
import { drawFormat, FORMAT_TEMPLATES } from "../../lib/poster-format";
import { drawCertificate, CERT_H, CERT_TEMPLATES, CERT_W } from "../../lib/certificate";
import { renderScorecard } from "../../lib/scorecard-image";
import { replay } from "../../lib/scoring-engine";
// @ts-expect-error esbuild dataurl loader
import glyphUrl from "../../public/brand/glyph-gold.png";

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage: (s: string) => void };
    innings: (msg: string) => void;
  }
}

const SERVER = "__SERVER__";
const post = (o: unknown) => window.ReactNativeWebView?.postMessage(JSON.stringify(o));

function load(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = /^https?:\/\//.test(src) ? `${SERVER}/api/img?u=${encodeURIComponent(src)}` : src;
  });
}

let glyph: Promise<HTMLImageElement | null> | null = null;

/** Replace { $img: url } and { $glyph: true } anywhere in the data with loaded images. */
async function hydrate(v: unknown): Promise<unknown> {
  if (Array.isArray(v)) return Promise.all(v.map(hydrate));
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if ("$img" in o) return typeof o.$img === "string" && o.$img ? load(o.$img) : null;
    if ("$glyph" in o) return (glyph ??= load(glyphUrl as string));
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(o)) out[k] = await hydrate(x);
    return out;
  }
  return v;
}

async function fonts() {
  try {
    await Promise.all([document.fonts.load('800 40px "Barlow Condensed"'), document.fonts.load('800 20px "Manrope"'), document.fonts.load('italic 800 20px "Manrope"')]);
  } catch {
    /* fall back to system fonts */
  }
}

async function render(m: { id: string; kind: string; data: unknown; design: string; size: string }) {
  await fonts();
  const d = (await hydrate(m.data)) as never;
  let c = document.createElement("canvas");
  switch (m.kind) {
    case "squad":
      drawPoster(c, d, m.design, m.size as never);
      break;
    case "event":
      drawEvent(c, d, m.design, m.size as never);
      break;
    case "format":
      drawFormat(c, d, m.design as never, m.size as never);
      break;
    case "award": {
      const [W, H] = AWARD_SIZES[m.size as keyof typeof AWARD_SIZES] ?? AWARD_SIZES.post;
      c.width = W;
      c.height = H;
      drawAward(c.getContext("2d")!, d, m.design as never, m.size as never);
      break;
    }
    case "certificate":
      c.width = CERT_W;
      c.height = CERT_H;
      drawCertificate(c.getContext("2d")!, d, m.design as never);
      break;
    case "scorecard": {
      const x = d as unknown as { setup: never; events: never; extras: never };
      c = renderScorecard(replay(x.setup, x.events), x.extras);
      break;
    }
    default:
      throw new Error(`Unknown poster: ${m.kind}`);
  }
  return c.toDataURL("image/jpeg", 0.92);
}

window.innings = (raw: string) => {
  let m: { id: string; kind: string; data: unknown; design: string; size: string };
  try {
    m = JSON.parse(raw);
  } catch {
    return;
  }
  render(m)
    .then((dataUrl) => post({ id: m.id, ok: true, dataUrl }))
    .catch((e) => post({ id: m.id, ok: false, error: e instanceof Error ? e.message : String(e) }));
};

post({
  meta: {
    squad: POSTER_DESIGNS.map((x) => ({ id: x.id, label: x.label })),
    event: TEMPLATES.map((x) => ({ id: x.id, label: x.label, kind: x.kind })),
    award: AWARD_TEMPLATES.map((x) => ({ id: x.id, label: x.name })),
    format: FORMAT_TEMPLATES.map((x) => ({ id: x.id, label: x.label })),
    certificate: CERT_TEMPLATES.map((x) => ({ id: x.id, label: x.name })),
  },
});
