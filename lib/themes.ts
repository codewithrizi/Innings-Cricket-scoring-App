/** App colour themes. Values are "R G B" so Tailwind can add opacity. */
export interface Theme {
  id: string;
  name: string;
  /** Swatches shown in the picker */
  swatch: [string, string];
  /** Status-bar colour */
  bar: string;
  vars: Record<string, string>;
}

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};

function theme(id: string, name: string, c: { chrome: string; chrome2: string; chrome3: string; line: string; numeral: string; canvas: string; link: string; primary: string; glow: string; deep: string; gold: string }): Theme {
  return {
    id,
    name,
    swatch: [c.chrome, c.gold],
    bar: c.chrome,
    vars: {
      "--c-navy": rgb(c.chrome),
      "--c-navy-2": rgb(c.chrome2),
      "--c-navy-3": rgb(c.chrome3),
      "--c-navy-line": rgb(c.line),
      "--c-mint": rgb(c.numeral),
      "--c-canvas": rgb(c.canvas),
      "--c-link": rgb(c.link),
      "--c-pitch": rgb(c.primary),
      "--c-pitch-glow": rgb(c.glow),
      "--c-pitch-deep": rgb(c.deep),
      "--c-amber": rgb(c.gold),
    },
  };
}

export const THEMES: Theme[] = [
  theme("royal", "Royal Green & Gold", { chrome: "#006A4E", chrome2: "#00563F", chrome3: "#0B7A5C", line: "#11634B", numeral: "#FFD24D", canvas: "#F1F5F2", link: "#00704F", primary: "#0B7A5C", glow: "#16A34A", deep: "#00513C", gold: "#F5B700" }),
  theme("navy", "Classic Navy", { chrome: "#0E1E33", chrome2: "#152A47", chrome3: "#1F3A61", line: "#25406A", numeral: "#5EE6C3", canvas: "#EEF1F5", link: "#1A6FE0", primary: "#12A150", glow: "#2BD47D", deep: "#0B6B36", gold: "#F5B700" }),
  theme("ocean", "Ocean Blue", { chrome: "#1D4ED8", chrome2: "#1E40AF", chrome3: "#2563EB", line: "#3558C9", numeral: "#7DD3FC", canvas: "#EEF3FA", link: "#1D4ED8", primary: "#2563EB", glow: "#38BDF8", deep: "#1E3A8A", gold: "#FACC15" }),
  theme("sunset", "Sunset Orange", { chrome: "#C2410C", chrome2: "#9A3412", chrome3: "#EA580C", line: "#B4501C", numeral: "#FFE08A", canvas: "#FBF4EE", link: "#C2410C", primary: "#EA580C", glow: "#FB923C", deep: "#9A3412", gold: "#1E293B" }),
  theme("midnight", "Midnight Red", { chrome: "#14161B", chrome2: "#1E2128", chrome3: "#2B2F38", line: "#353A45", numeral: "#FF6B6B", canvas: "#EEF0F3", link: "#C81E1E", primary: "#DC2626", glow: "#EF4444", deep: "#991B1B", gold: "#F5B700" }),
  theme("steel", "Steel Grey & Lime", { chrome: "#334155", chrome2: "#1E293B", chrome3: "#475569", line: "#4B5A70", numeral: "#BEF264", canvas: "#F1F4F7", link: "#2563EB", primary: "#4D7C0F", glow: "#84CC16", deep: "#365314", gold: "#BEF264" }),
];

export const DEFAULT_THEME = "royal";
export const THEME_KEY = "innings:theme";

export function themeCss(): string {
  const root = THEMES.find((t) => t.id === DEFAULT_THEME)!;
  const block = (t: Theme) => Object.entries(t.vars).map(([k, v]) => `${k}:${v}`).join(";");
  return [`:root{${block(root)}}`, ...THEMES.map((t) => `html[data-theme="${t.id}"]{${block(t)}}`)].join("\n");
}
