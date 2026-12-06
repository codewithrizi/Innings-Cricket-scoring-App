import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { Crown, Share2 } from "lucide-react-native";
import { action } from "../../src/api";
import { GLYPH, img, usePosterEngine } from "../../src/PosterEngine";
import { shareImage } from "../../src/share";
import { proOn, showRewarded, videosOn } from "../../src/ads";
import { Button, Caps, Chip, Empty, ErrorText, Field, Grid, Header, Segmented } from "../../src/ui/kit";
import { C, R } from "../../src/theme";

const SIZES: ("wide" | "post" | "square" | "story")[] = ["wide", "post", "square", "story"];
const RATIO = { wide: 1920 / 1080, post: 1080 / 1350, square: 1, story: 1080 / 1920 };
const FREE = ["schedule"];

/** Tournament format / standings / bracket poster. */
export default function FormatPoster() {
  const { t } = useLocalSearchParams<{ t: string }>();
  const engine = usePosterEngine();
  const [input, setInput] = useState<Record<string, unknown> | null>(null);
  const [title, setTitle] = useState("");
  const [tpl, setTpl] = useState("schedule");
  const [size, setSize] = useState<(typeof SIZES)[number]>("wide");
  const [out, setOut] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pay, setPay] = useState({ ads: false, pro: false });
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());

  useEffect(() => {
    void action<Record<string, unknown> | null>("poster.freshFormat", t)
      .then((r) => {
        if (!r.result) return setErr("No format data yet.");
        setInput(r.result);
        setTitle(String(r.result.title ?? ""));
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Couldn't load."));
    void Promise.all([videosOn(), proOn()]).then(([ads, pro]) => setPay({ ads, pro }));
  }, [t]);

  const data = useMemo(() => (input ? { ...input, title, logo: img(input.logo as string | null), glyph: GLYPH } : null), [input, title]);
  const locked = pay.ads && !pay.pro && !FREE.includes(tpl) && !unlocked.has(tpl);

  useEffect(() => {
    if (!data) return;
    let live = true;
    const h = setTimeout(() => {
      setBusy(true);
      engine
        .render({ kind: "format", data, design: tpl, size })
        .then((d) => live && setOut(d))
        .catch((e) => live && setErr(e instanceof Error ? e.message : "Couldn't make the poster."))
        .finally(() => live && setBusy(false));
    }, 300);
    return () => {
      live = false;
      clearTimeout(h);
    };
  }, [data, tpl, size, engine]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Format poster" back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {!input ? (
          err ? <Empty title={err} /> : <ActivityIndicator color={C.purple} style={{ marginTop: 40 }} />
        ) : (
          <>
            <View style={[st.preview, { aspectRatio: RATIO[size] }]}>
              {out ? <Image source={{ uri: out }} style={{ width: "100%", height: "100%" }} contentFit="contain" /> : null}
              {busy && (
                <View style={st.busy}>
                  <ActivityIndicator color={C.white} />
                </View>
              )}
            </View>
            <View style={{ marginTop: 14 }}>
              <Segmented options={["Wide", "Post", "Square", "Status"]} value={SIZES.indexOf(size)} onChange={(i) => setSize(SIZES[i])} />
            </View>
            <Caps style={st.block}>Design</Caps>
            <Grid>
              {(engine.meta?.format ?? []).map((d) => (
                <Chip key={d.id} label={d.label} hint={pay.ads && !pay.pro && !FREE.includes(d.id) ? "Premium" : undefined} active={tpl === d.id} onPress={() => setTpl(d.id)} />
              ))}
            </Grid>
            <View style={{ height: 14 }} />
            <Field label="Title" value={title} onChangeText={setTitle} />
            <ErrorText>{err}</ErrorText>
            {locked ? (
              <>
                <Button title="Watch a video to unlock this design" kind="gold" onPress={async () => (await showRewarded()) && setUnlocked((u) => new Set(u).add(tpl))} style={{ marginTop: 10 }} />
                <Button title="Get Pro: every poster, no ads" kind="ghost" icon={<Crown color={C.gold} size={16} />} onPress={() => router.push("/pro")} />
              </>
            ) : (
              <Button title="Share poster" icon={<Share2 color={C.white} size={18} />} disabled={!out || busy} onPress={() => out && void shareImage(out, title || "format")} style={{ marginTop: 10 }} />
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  preview: { width: "100%", borderRadius: R.lg, overflow: "hidden", backgroundColor: C.black },
  busy: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.25)" },
  block: { marginTop: 18, marginBottom: 10, marginLeft: 4 },
});
