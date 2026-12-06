import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { Crown, Lock, Share2 } from "lucide-react-native";
import { router } from "expo-router";
import { api } from "../../src/api";
import { GLYPH, img, usePosterEngine } from "../../src/PosterEngine";
import { shareImage } from "../../src/share";
import { proOn, showRewarded, videosOn } from "../../src/ads";
import { Button, Caps, Chip, Empty, ErrorText, Grid, Header, Segmented } from "../../src/ui/kit";
import { C, R } from "../../src/theme";

interface Input {
  team: string;
  short: string;
  color: string;
  event: string | null;
  city: string | null;
  logo: string | null;
  players: { name: string; tag: string | null; captain: boolean; role?: string | null; photo: string | null; cut?: string | null }[];
}

const FREE = ["board", "spotlight"];

/** Squad poster with every design from the website; premium designs need one video (or Pro). */
export default function SquadPoster() {
  const { kind, id } = useLocalSearchParams<{ kind: "team" | "entry"; id: string }>();
  const engine = usePosterEngine();
  const [input, setInput] = useState<Input | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [design, setDesign] = useState("board");
  const [size, setSize] = useState<"post" | "story">("post");
  const [out, setOut] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());
  const [paywall, setPaywall] = useState({ ads: false, pro: false });

  useEffect(() => {
    void api<Input>(`/api/native/poster/squad?kind=${kind}&id=${id}`).then(setInput).catch((e) => setErr(e instanceof Error ? e.message : "Couldn't load."));
    void Promise.all([videosOn(), proOn()]).then(([ads, pro]) => setPaywall({ ads, pro }));
  }, [kind, id]);

  const data = useMemo(() => {
    if (!input) return null;
    const anyCut = input.players.some((p) => p.cut);
    return {
      team: input.team,
      short: input.short,
      color: input.color,
      event: input.event,
      city: input.city,
      logo: img(input.logo),
      glyph: GLYPH,
      cut: anyCut,
      players: input.players.map((p) => ({ name: p.name, tag: p.tag, captain: p.captain, role: p.role ?? null, photo: img(anyCut ? p.cut ?? p.photo : p.photo) })),
    };
  }, [input]);

  useEffect(() => {
    if (!data) return;
    const isPremium = paywall.ads && !paywall.pro && !FREE.includes(design);
    setLocked(isPremium && !unlocked.has(design));
    let live = true;
    setBusy(true);
    setErr(null);
    engine
      .render({ kind: "squad", data, design, size })
      .then((d) => live && setOut(d))
      .catch((e) => live && setErr(e instanceof Error ? e.message : "Couldn't make the poster."))
      .finally(() => live && setBusy(false));
    return () => {
      live = false;
    };
  }, [data, design, size, engine, paywall, unlocked]);

  const designs = engine.meta?.squad ?? [
    { id: "board", label: "Board" },
    { id: "spotlight", label: "Spotlight" },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Squad poster" subtitle={input?.team} back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {!input ? (
          err ? <Empty title={err} /> : <ActivityIndicator color={C.purple} style={{ marginTop: 40 }} />
        ) : (
          <>
            <View style={[st.preview, { aspectRatio: size === "post" ? 1080 / 1350 : 1080 / 1920 }]}>
              {out ? <Image source={{ uri: out }} style={{ width: "100%", height: "100%" }} contentFit="contain" /> : null}
              {busy && (
                <View style={st.busy}>
                  <ActivityIndicator color={C.white} />
                </View>
              )}
              {locked && !busy && (
                <View style={st.lock}>
                  <Lock color={C.white} size={22} />
                  <Text style={st.lockText}>Premium design</Text>
                </View>
              )}
            </View>

            <View style={{ marginTop: 14 }}>
              <Segmented options={["Post 4:5", "Status 9:16"]} value={size === "post" ? 0 : 1} onChange={(i) => setSize(i === 0 ? "post" : "story")} />
            </View>

            <Caps style={st.block}>Design</Caps>
            <Grid>
              {designs.map((d) => (
                <Chip key={d.id} label={d.label} hint={paywall.ads && !paywall.pro && !FREE.includes(d.id) ? "Premium" : undefined} active={design === d.id} onPress={() => setDesign(d.id)} />
              ))}
            </Grid>

            <ErrorText>{err}</ErrorText>
            {locked ? (
              <>
                <Button
                  title="Watch a video to unlock this design"
                  kind="gold"
                  onPress={async () => {
                    if (await showRewarded()) setUnlocked((u) => new Set(u).add(design));
                  }}
                  style={{ marginTop: 16 }}
                />
                <Button title="Get Pro: every poster, no ads" kind="ghost" icon={<Crown color={C.gold} size={16} />} onPress={() => router.push("/pro")} />
              </>
            ) : (
              <Button
                title="Share poster"
                icon={<Share2 color={C.white} size={18} />}
                disabled={!out || busy}
                onPress={async () => {
                  if (!out) return;
                  await shareImage(out, `${input.team}-squad`);
                  if (!FREE.includes(design)) setUnlocked((u) => (u.delete(design), new Set(u)));
                }}
                style={{ marginTop: 16 }}
              />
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
  lock: { position: "absolute", top: 12, right: 12, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 6 },
  lockText: { color: C.white, fontWeight: "800", fontSize: 12 },
  block: { marginTop: 18, marginBottom: 10, marginLeft: 4 },
});
