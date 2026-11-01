"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const MUTE_KEY = "innings:muted";

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Zero-latency voice callouts.
 * - Browser / PWA: window.speechSynthesis (voices are pre-warmed on mount).
 * - Android (Capacitor): native TTS plugin, because Android WebView has no speechSynthesis.
 * Mute state persists across sessions.
 */
export function useSpeech() {
  const [muted, setMuted] = useState(false);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const nativeRef = useRef<null | { speak: (o: { text: string; lang: string; rate: number; pitch: number; volume: number }) => Promise<void>; stop: () => Promise<void> }>(null);

  useEffect(() => {
    setMuted(readMuted());

    let cancelled = false;
    (async () => {
      try {
        const { Capacitor } = await import("@capacitor/core");
        if (Capacitor.isNativePlatform()) {
          const mod = await import("@capacitor-community/text-to-speech");
          if (!cancelled) nativeRef.current = mod.TextToSpeech;
        }
      } catch {
        /* web — fall back to speechSynthesis */
      }
    })();

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const pickVoice = () => {
        const voices = window.speechSynthesis.getVoices();
        voiceRef.current =
          voices.find((v) => /en-(GB|IN|AU)/i.test(v.lang) && /male|daniel|rishi|google/i.test(v.name)) ??
          voices.find((v) => v.lang.toLowerCase().startsWith("en")) ??
          voices[0] ??
          null;
      };
      pickVoice();
      window.speechSynthesis.addEventListener("voiceschanged", pickVoice);
      return () => {
        cancelled = true;
        window.speechSynthesis.removeEventListener("voiceschanged", pickVoice);
      };
    }
    return () => {
      cancelled = true;
    };
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (muted || !text) return;
      const native = nativeRef.current;
      if (native) {
        void native.stop().finally(() => native.speak({ text, lang: "en-GB", rate: 1.15, pitch: 1.0, volume: 1.0 }).catch(() => undefined));
        return;
      }
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      const synth = window.speechSynthesis;
      synth.cancel(); // interrupt any previous callout → zero queueing latency
      const u = new SpeechSynthesisUtterance(text);
      if (voiceRef.current) u.voice = voiceRef.current;
      u.rate = 1.15;
      u.pitch = 1;
      u.volume = 1;
      synth.speak(u);
    },
    [muted],
  );

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      try {
        localStorage.setItem(MUTE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      if (next && typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
      return next;
    });
  }, []);

  return { speak, muted, toggleMute };
}
