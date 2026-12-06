import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { Camera, Crown, Lock, Share2 } from "lucide-react-native";
import { api } from "../../src/api";
import { GLYPH, img, usePosterEngine } from "../../src/PosterEngine";
import { shareImage } from "../../src/share";
import { pickPhoto } from "../../src/photos";
import { proOn, showRewarded, videosOn } from "../../src/ads";
import { replay, type MatchSetup, type ScoringEvent } from "../../src/shared/scoring-engine";
import { Button, Caps, Chip, Empty, ErrorText, Grid, Header, Segmented } from "../../src/ui/kit";
import { C, R } from "../../src/theme";

interface Awards {
  allowed: boolean;
  finished: boolean;
  result: string | null;
  tournament: string | null;
  performers: { name: string; team: string; userId: string | null; line: string; chips: [string, string][]; photo: string | null; cut: string | null }[];
}

interface TourEntry {
  id: string;
  label: string;
  kicker: string;
  headline: string;
  name: string;
  team: string;
  teamShort: string;
  color: string;
  teamLogo: string | null;
  photo: string | null;
  cut: string | null;
  stats: [string, string][];
  event: string;
  note: string;
}

const FREE = ["a-gold", "a-stadium"];
const SIZES: ("post" | "square" | "story")[] = ["post", "square", "story"];

/** Player of the Match poster (organiser / scorer), every award design from the website. */
export default function AwardPosterScreen() {
  const { match, t } = useLocalSearchParams<{ match?: string; t?: string }>();
  const engine = usePosterEngine();
  const [aw, setAw] = useState<Awards | null>(null);
  const [setup, setSetup] = useState<MatchSetup | null>(null);
  const [events, setEvents] = useState<ScoringEvent[]>([]);
  const [pick, setPick] = useState(0);
  const [tpl, setTpl] = useState("a-gold");
  const [size, setSize] = useState<"post" | "square" | "story">("post");
  const [ownPhoto, setOwnPhoto] = useState<string | null>(null);
  const [out, setOut] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pay, setPay] = useState({ ads: false, pro: false });
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());

  const [tour, setTour] = useState<TourEntry[] | null>(null);
  useEffect(() => {
    if (t) {
      void api<{ entries: TourEntry[] }>(`/api/native/tournament-awards/${t}`)
        .then((r) => setTour(r.entries))
        .catch((e) => setErr(e instanceof Error ? e.message : "Couldn't load."));
    } else if (match) {
      void api<Awards>(`/api/native/awards/${match}`).then(setAw).catch((e) => setErr(e instanceof Error ? e.message : "Couldn't load."));
      void api<{ setup: MatchSetup; events: ScoringEvent[] }>(`/api/live/${match}`).then((r) => (setSetup(r.setup), setEvents(r.events))).catch(() => undefined);
    }
    void Promise.all([videosOn(), proOn()]).then(([ads, pro]) => setPay({ ads, pro }));
  }, [match]);

  const p = aw?.performers[pick];
  const te = tour?.[pick];
  const data = useMemo(() => {
    if (te) {
      const photo = ownPhoto ?? te.cut ?? te.photo;
      return { kicker: te.kicker, headline: te.headline, name: te.name, team: te.team, teamShort: te.teamShort, color: te.color, teamLogo: img(te.teamLogo), photo: photo ? (ownPhoto ? { $img: ownPhoto } : img(photo)) : null, isCut: !ownPhoto && !!te.cut, stats: te.stats, event: te.event, note: te.note, glyph: GLYPH };
    }
    if (!p || !setup) return null;
    const t = [setup.teamA, setup.teamB].find((x) => x.name === p.team) ?? setup.teamA;
    let note = aw?.result ?? "";
    try {
      note = replay(setup, events).result?.summary ?? note;
    } catch {
      /* keep server text */
    }
    const photo = ownPhoto ?? p.cut ?? p.photo;
    return {
      kicker: "PLAYER OF THE",
      headline: "MATCH",
      name: p.name,
      team: t.name,
      teamShort: t.shortName,
      color: t.color || "#0b6b4e",
      teamLogo: img(t.logoUrl),
      photo: photo ? (ownPhoto ? { $img: ownPhoto } : img(photo)) : null,
      isCut: !ownPhoto && !!p.cut,
      stats: p.chips,
      event: [`${setup.teamA.shortName} vs ${setup.teamB.shortName}`, aw?.tournament].filter(Boolean).join(" · "),
      note,
      glyph: GLYPH,
    };
  }, [p, te, setup, events, aw, ownPhoto]);

  const locked = pay.ads && !pay.pro && !FREE.includes(tpl) && !unlocked.has(tpl);

  useEffect(() => {
    if (!data) return;
    let live = true;
    setBusy(true);
    engine
      .render({ kind: "award", data, design: tpl, size })
      .then((d) => live && setOut(d))
      .catch((e) => live && setErr(e instanceof Error ? e.message : "Couldn't make the poster."))
      .finally(() => live && setBusy(false));
    return () => {
      live = false;
    };
  }, [data, tpl, size, engine]);

  if (aw && !aw.allowed)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header title="Player of the Match" back />
        <Empty title="Only the organiser or scorer can make this poster." />
      </View>
    );

  const designs = engine.meta?.award ?? [{ id: "a-gold", label: "Gold" }];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={t ? "Tournament awards" : "Player of the Match"} back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {!tour && (!aw || !setup) ? (
          err ? <Empty title={err} /> : <ActivityIndicator color={C.purple} style={{ marginTop: 40 }} />
        ) : (tour ?? aw?.performers ?? []).length === 0 ? (
          <Empty title="No performers yet" />
        ) : (
          <>
            <View style={[st.preview, { aspectRatio: size === "post" ? 1080 / 1350 : size === "square" ? 1 : 1080 / 1920 }]}>
              {out ? <Image source={{ uri: out }} style={{ width: "100%", height: "100%" }} contentFit="contain" /> : null}
              {busy && (
                <View style={st.busy}>
                  <ActivityIndicator color={C.white} />
                </View>
              )}
              {locked && (
                <View style={st.lock}>
                  <Lock color={C.white} size={16} />
                  <Text style={st.lockText}>Premium</Text>
                </View>
              )}
            </View>
            <View style={{ marginTop: 14 }}>
              <Segmented options={["Post", "Square", "Status"]} value={SIZES.indexOf(size)} onChange={(i) => setSize(SIZES[i])} />
            </View>
            <Caps style={st.block}>Player</Caps>
            <Grid>
              {tour
                ? tour.map((x, i) => <Chip key={x.id} label={x.label} hint={x.name} active={pick === i} onPress={() => (setPick(i), setOwnPhoto(null))} />)
                : aw?.performers.map((x, i) => <Chip key={x.name + i} label={x.name} hint={x.line} active={pick === i} onPress={() => (setPick(i), setOwnPhoto(null))} />)}
            </Grid>
            <Button title={ownPhoto ? "Photo changed ✓" : "Use another photo"} kind="light" small icon={<Camera color={C.ink} size={16} />} onPress={async () => setOwnPhoto((await pickPhoto({ square: false })) ?? ownPhoto)} style={{ marginTop: 10 }} />
            <Caps style={st.block}>Design</Caps>
            <Grid>
              {designs.map((d) => (
                <Chip key={d.id} label={d.label} hint={pay.ads && !pay.pro && !FREE.includes(d.id) ? "Premium" : undefined} active={tpl === d.id} onPress={() => setTpl(d.id)} />
              ))}
            </Grid>
            <ErrorText>{err}</ErrorText>
            {locked ? (
              <>
                <Button title="Watch a video to unlock" kind="gold" onPress={async () => (await showRewarded()) && setUnlocked((u) => new Set(u).add(tpl))} style={{ marginTop: 16 }} />
                <Button title="Get Pro: every poster, no ads" kind="ghost" icon={<Crown color={C.gold} size={16} />} onPress={() => router.push("/pro")} />
              </>
            ) : (
              <Button
                title="Share poster"
                icon={<Share2 color={C.white} size={18} />}
                disabled={!out || busy}
                onPress={async () => {
                  if (!out) return;
                  await shareImage(out, `award-${te?.name ?? p?.name ?? "player"}`);
                  if (!FREE.includes(tpl)) setUnlocked((u) => (u.delete(tpl), new Set(u)));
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
  lock: { position: "absolute", top: 12, right: 12, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 5 },
  lockText: { color: C.white, fontWeight: "800", fontSize: 12 },
  block: { marginTop: 18, marginBottom: 10, marginLeft: 4 },
});
