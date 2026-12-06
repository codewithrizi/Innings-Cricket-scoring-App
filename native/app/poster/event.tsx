import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { Camera, Crown, Share2 } from "lucide-react-native";
import { api } from "../../src/api";
import { GLYPH, usePosterEngine } from "../../src/PosterEngine";
import { shareImage } from "../../src/share";
import { pickPhoto } from "../../src/photos";
import { proOn, showRewarded, videosOn } from "../../src/ads";
import { Button, Caps, Chip, ErrorText, Field, Grid, Header, Segmented } from "../../src/ui/kit";
import { C, R } from "../../src/theme";

const FREE = ["t-floodlit", "t-gold"];
const SIZES: ("post" | "square" | "story")[] = ["post", "square", "story"];

/** Tournament announcement poster (all tournament designs from the website). */
export default function EventPoster() {
  const { t } = useLocalSearchParams<{ t: string }>();
  const engine = usePosterEngine();
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [presenter, setPresenter] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [venue, setVenue] = useState("");
  const [info, setInfo] = useState("");
  const [contact, setContact] = useState("");
  const [hero, setHero] = useState<string | null>(null);
  const [tpl, setTpl] = useState("t-floodlit");
  const [size, setSize] = useState<"post" | "square" | "story">("post");
  const [out, setOut] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pay, setPay] = useState({ ads: false, pro: false });
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (t)
      void api<{ title: string; city: string; venue: string | null; startDate: string | null; oversPerInnings: number; club: { name: string } | null; registration: { entryFee: number | null; prizeInfo: string | null; contactPhone: string | null } }>(`/api/native/tournament/${t}`).then((d) => {
        setTitle(d.title);
        setSubtitle(`${d.oversPerInnings} overs`);
        setPresenter(d.club?.name ?? "");
        setDate(d.startDate ? d.startDate.slice(0, 10) : "");
        setVenue(d.venue || d.city);
        setInfo([d.registration.entryFee ? `Entry Rs ${d.registration.entryFee}` : null, d.registration.prizeInfo].filter(Boolean).join(" · "));
        setContact(d.registration.contactPhone ?? "");
      });
    void Promise.all([videosOn(), proOn()]).then(([ads, pro]) => setPay({ ads, pro }));
  }, [t]);

  const data = useMemo(
    () => ({ title, subtitle, presenter, date, time, venue, info, contact, color: "#7B3FE4", logo: null, glyph: GLYPH, hero: hero ? { $img: hero } : null, heroCut: false, heroArt: "trophy", capCut: false }),
    [title, subtitle, presenter, date, time, venue, info, contact, hero],
  );
  const locked = pay.ads && !pay.pro && !FREE.includes(tpl) && !unlocked.has(tpl);

  useEffect(() => {
    if (!title) return;
    let live = true;
    const h = setTimeout(() => {
      setBusy(true);
      engine
        .render({ kind: "event", data, design: tpl, size })
        .then((d) => live && setOut(d))
        .catch((e) => live && setErr(e instanceof Error ? e.message : "Couldn't make the poster."))
        .finally(() => live && setBusy(false));
    }, 400);
    return () => {
      live = false;
      clearTimeout(h);
    };
  }, [data, tpl, size, engine, title]);

  const designs = (engine.meta?.event ?? []).filter((d) => d.kind === "tournament");

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Tournament poster" back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={[st.preview, { aspectRatio: size === "post" ? 1080 / 1350 : size === "square" ? 1 : 1080 / 1920 }]}>
          {out ? <Image source={{ uri: out }} style={{ width: "100%", height: "100%" }} contentFit="contain" /> : null}
          {busy && (
            <View style={st.busy}>
              <ActivityIndicator color={C.white} />
            </View>
          )}
        </View>
        <View style={{ marginTop: 14 }}>
          <Segmented options={["Post", "Square", "Status"]} value={SIZES.indexOf(size)} onChange={(i) => setSize(SIZES[i])} />
        </View>
        <Caps style={st.block}>Design</Caps>
        <Grid>
          {designs.map((d) => (
            <Chip key={d.id} label={d.label} hint={pay.ads && !pay.pro && !FREE.includes(d.id) ? "Premium" : undefined} active={tpl === d.id} onPress={() => setTpl(d.id)} />
          ))}
        </Grid>
        <Caps style={st.block}>Text</Caps>
        <Field label="Title" value={title} onChangeText={setTitle} />
        <Field label="Subtitle" value={subtitle} onChangeText={setSubtitle} />
        <Field label="Presented by" value={presenter} onChangeText={setPresenter} />
        <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
        <Field label="Time (HH:MM)" value={time} onChangeText={setTime} />
        <Field label="Venue" value={venue} onChangeText={setVenue} />
        <Field label="Info (entry fee, prizes…)" value={info} onChangeText={setInfo} />
        <Field label="Contact" value={contact} onChangeText={setContact} />
        <Button title={hero ? "Photo added ✓" : "Add a photo (optional)"} kind="light" small icon={<Camera color={C.ink} size={16} />} onPress={async () => setHero((await pickPhoto({ square: false })) ?? hero)} />
        <ErrorText>{err}</ErrorText>
        {locked ? (
          <>
            <Button title="Watch a video to unlock this design" kind="gold" onPress={async () => (await showRewarded()) && setUnlocked((u) => new Set(u).add(tpl))} style={{ marginTop: 16 }} />
            <Button title="Get Pro: every poster, no ads" kind="ghost" icon={<Crown color={C.gold} size={16} />} onPress={() => router.push("/pro")} />
          </>
        ) : (
          <Button
            title="Share poster"
            icon={<Share2 color={C.white} size={18} />}
            disabled={!out || busy}
            onPress={async () => {
              if (!out) return;
              await shareImage(out, title || "tournament");
              if (!FREE.includes(tpl)) setUnlocked((u) => (u.delete(tpl), new Set(u)));
            }}
            style={{ marginTop: 16 }}
          />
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
