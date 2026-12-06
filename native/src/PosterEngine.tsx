import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { POSTER_HTML } from "./posterBundle";

export interface PosterMeta {
  squad: { id: string; label: string }[];
  event: { id: string; label: string; kind: string }[];
  award: { id: string; label: string }[];
  format: { id: string; label: string }[];
  certificate: { id: string; label: string }[];
}
type Req = { kind: string; data: unknown; design: string; size: string };
interface Engine {
  meta: PosterMeta | null;
  render: (r: Req) => Promise<string>;
}

const Ctx = createContext<Engine | null>(null);

/** Hidden offline page that draws posters with the website's canvas code. */
export function PosterEngineProvider({ children }: { children: ReactNode }) {
  const web = useRef<WebView>(null);
  const [meta, setMeta] = useState<PosterMeta | null>(null);
  const waiting = useRef(new Map<string, { ok: (s: string) => void; fail: (e: Error) => void }>());
  const queue = useRef<string[]>([]);
  const loaded = useRef(false);

  const send = (msg: string) => {
    if (!loaded.current) return void queue.current.push(msg);
    web.current?.injectJavaScript(`window.innings(${JSON.stringify(msg)});true;`);
  };

  const render = useCallback(
    (r: Req) =>
      new Promise<string>((ok, fail) => {
        const id = Math.random().toString(36).slice(2);
        waiting.current.set(id, { ok, fail });
        send(JSON.stringify({ id, ...r }));
        setTimeout(() => {
          if (waiting.current.has(id)) {
            waiting.current.delete(id);
            fail(new Error("The poster took too long. Check your internet and try again."));
          }
        }, 45000);
      }),
    [],
  );

  return (
    <Ctx.Provider value={{ meta, render }}>
      {children}
      <View style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} pointerEvents="none">
        <WebView
          ref={web as never}
          originWhitelist={["*"]}
          source={{ html: POSTER_HTML, baseUrl: "https://innings.codewithrizi.online" }}
          javaScriptEnabled
          onLoadEnd={() => {
            loaded.current = true;
            for (const m of queue.current.splice(0)) send(m);
          }}
          onMessage={(e: WebViewMessageEvent) => {
            try {
              const m = JSON.parse(e.nativeEvent.data) as { meta?: PosterMeta; id?: string; ok?: boolean; dataUrl?: string; error?: string };
              if (m.meta) return setMeta(m.meta);
              const w = m.id ? waiting.current.get(m.id) : undefined;
              if (!w || !m.id) return;
              waiting.current.delete(m.id);
              if (m.ok && m.dataUrl) w.ok(m.dataUrl);
              else w.fail(new Error(m.error || "Couldn't make the poster."));
            } catch {
              /* ignore */
            }
          }}
        />
      </View>
    </Ctx.Provider>
  );
}

export function usePosterEngine(): Engine {
  const v = useContext(Ctx);
  if (!v) throw new Error("PosterEngineProvider missing");
  return v;
}

/** Image reference the engine loads (through the server's image proxy). */
export const img = (url: string | null | undefined) => (url ? { $img: url } : null);
export const GLYPH = { $glyph: true };
