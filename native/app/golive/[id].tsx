import { useCallback, useEffect, useState } from "react";
import { Alert, NativeModules, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import { Copy, KeyRound, Lock, MonitorPlay, PlayCircle, Video } from "lucide-react-native";
import { action, SERVER } from "../../src/api";
import { showRewarded, videosOn } from "../../src/ads";
import { useAuth } from "../../src/auth";
import { Button, Caps, Chip, Empty, ErrorText, Field, Grid, Header } from "../../src/ui/kit";
import { C, R, shadow } from "../../src/theme";

interface Options {
  trialsLeft: number;
  credits: number;
  passLeft: number;
  proPlusLeft: number;
  tournamentId: string | null;
}
interface Info {
  unlocked: boolean;
  personalPath: string | null;
  path: string | null;
  scope: "EVENT" | "MATCH" | null;
  inEvent: boolean;
  options?: Options | null;
}

const SERVERS = { youtube: "rtmp://a.rtmp.youtube.com/live2", facebook: "rtmps://live-api-s.facebook.com:443/rtmp" } as const;
const KEY = "innings.golive";
const Live = NativeModules.InningsLive as { start: (o: object) => Promise<boolean> } | undefined;

/** Go Live: unlock the scoreboard overlay for this match, then stream from this phone's camera (or use another streaming app). */
export default function GoLive() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const [info, setInfo] = useState<Info | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [ads, setAds] = useState(false);
  const [platform, setPlatform] = useState<"youtube" | "facebook" | "custom">("youtube");
  const [server, setServer] = useState("");
  const [key, setKey] = useState("");
  const [quality, setQuality] = useState("720");

  const load = useCallback(async () => {
    try {
      const r = await action<Info | { error: string }>("stream.getOverlayInfo", id);
      if ("error" in r.result) setErr(r.result.error);
      else setInfo(r.result);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't load.");
    }
  }, [id]);

  useEffect(() => {
    if (!session) return;
    void load();
    void videosOn().then(setAds);
    void AsyncStorage.getItem(KEY).then((v) => {
      if (!v) return;
      const s = JSON.parse(v) as { platform?: typeof platform; server?: string; key?: string; quality?: string };
      if (s.platform) setPlatform(s.platform);
      if (s.server) setServer(s.server);
      if (s.key) setKey(s.key);
      if (s.quality) setQuality(s.quality);
    });
  }, [session, load]);

  const apply = (r: { result: Info | { error: string } }) => {
    if ("error" in r.result) setErr(r.result.error);
    else setInfo(r.result);
  };

  if (!session)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header title="Go Live" back />
        <Empty title="Sign in to go live" action={<Button title="Sign in" onPress={() => router.push("/login")} style={{ marginTop: 14, alignSelf: "stretch" }} />} />
      </View>
    );

  const overlay = info?.path ? `${SERVER}${info.path}` : "";
  const fixed = info?.personalPath ? `${SERVER}${info.personalPath}` : null;
  const o = info?.options;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Go Live" subtitle="Scoreboard on your live stream" back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {!info ? (
          err ? <Empty title={err} text="Score the first ball and make sure you're online, then try again." /> : null
        ) : !info.unlocked ? (
          <>
            <View style={st.lockBox}>
              <View style={st.lockIcon}>
                <Lock color={C.white} size={24} />
              </View>
              <Text style={st.lockTitle}>Unlock Go Live for this match</Text>
              <Text style={st.lockText}>Stream to YouTube or Facebook with the live scoreboard on the video.</Text>
            </View>

            {o && o.proPlusLeft > 0 && <Button title={`Use Pro Plus (${o.proPlusLeft} left this year)`} loading={busy === "pp"} onPress={async () => (setBusy("pp"), apply(await action("stream.unlockWithPurchase", id, "PRO_PLUS")), setBusy(null))} style={st.gap} />}
            {o && o.passLeft > 0 && <Button title={`Use tournament pass (${o.passLeft} left)`} loading={busy === "pass"} onPress={async () => (setBusy("pass"), apply(await action("stream.unlockWithPurchase", id, "PASS")), setBusy(null))} style={st.gap} />}
            {o && o.credits > 0 && <Button title={`Use a match token (${o.credits} left)`} loading={busy === "cr"} onPress={async () => (setBusy("cr"), apply(await action("stream.unlockWithPurchase", id, "CREDIT")), setBusy(null))} style={st.gap} />}
            {ads && (!o || o.trialsLeft > 0) && (
              <Button
                title={o ? `Watch a video to unlock (${o.trialsLeft} free left)` : "Watch a video to unlock"}
                kind="gold"
                icon={<PlayCircle color="#1a1405" size={19} />}
                loading={busy === "ad"}
                onPress={async () => {
                  setBusy("ad");
                  setErr(null);
                  if (await showRewarded()) apply(await action("stream.unlockWithAd", id));
                  else setErr("The video didn't finish. Try again.");
                  setBusy(null);
                }}
                style={st.gap}
              />
            )}
            <Button title="Buy match tokens or Pro Plus" kind="light" onPress={() => router.push(`/pro?match=${id}${o?.tournamentId ? `&t=${o.tournamentId}` : ""}`)} style={st.gap} />

            <Caps style={st.block}>Or use an access code</Caps>
            <Field value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder="INN-XXXX-XXXX" autoCapitalize="characters" maxLength={16} style={{ textAlign: "center", fontSize: 18, letterSpacing: 3 }} />
            <Button title="Unlock" icon={<KeyRound color={C.white} size={17} />} loading={busy === "code"} disabled={code.replace(/[^0-9A-Z]/gi, "").length < 8} onPress={async () => (setBusy("code"), setErr(null), apply(await action("stream.redeemStreamToken", id, code)), setBusy(null))} />
            <ErrorText>{err}</ErrorText>
          </>
        ) : (
          <>
            <View style={st.okBox}>
              <MonitorPlay color={C.purple} />
              <Text style={st.okText}>{info.scope === "EVENT" ? "Unlocked for every match of this tournament." : "Unlocked for this match."}</Text>
            </View>

            <Caps style={st.block}>Stream from this phone</Caps>
            <View style={st.card}>
              <Grid>
                <Chip label="YouTube" active={platform === "youtube"} onPress={() => setPlatform("youtube")} />
                <Chip label="Facebook" active={platform === "facebook"} onPress={() => setPlatform("facebook")} />
                <Chip label="Other (RTMP)" active={platform === "custom"} onPress={() => setPlatform("custom")} />
              </Grid>
              <View style={{ height: 12 }} />
              {platform === "custom" && <Field label="Stream URL" value={server} onChangeText={setServer} placeholder="rtmp://…" autoCapitalize="none" />}
              <Field label="Stream key" value={key} onChangeText={setKey} placeholder="Paste from YouTube / Facebook" autoCapitalize="none" secureTextEntry />
              <Grid>
                {["480", "720", "1080"].map((q) => (
                  <Chip key={q} label={`${q}p`} active={quality === q} onPress={() => setQuality(q)} />
                ))}
              </Grid>
              <Button
                title="Go Live"
                kind="danger"
                icon={<Video color={C.white} size={18} />}
                onPress={async () => {
                  const base = platform === "custom" ? server.trim() : SERVERS[platform];
                  if (!/^rtmps?:\/\//.test(base)) return Alert.alert("Add the stream URL (starts with rtmp://).");
                  if (!key.trim()) return Alert.alert("Paste your stream key.");
                  await AsyncStorage.setItem(KEY, JSON.stringify({ platform, server, key: key.trim(), quality }));
                  try {
                    await Live?.start({ rtmpUrl: `${base.replace(/\/$/, "")}/${key.trim()}`, overlayUrl: overlay, quality });
                  } catch (e) {
                    Alert.alert("Couldn't start", e instanceof Error ? e.message : "");
                  }
                }}
                style={{ marginTop: 14 }}
              />
              <Button title="Record video with scoreboard (no stream)" kind="light" onPress={() => void Live?.start({ recordOnly: true, overlayUrl: overlay, quality }).catch(() => undefined)} style={{ marginTop: 10 }} />
              <Text style={st.hint}>Your stream key stays on this phone only.</Text>
            </View>

            <Caps style={st.block}>Or use another streaming app</Caps>
            {fixed && (
              <View style={st.card}>
                <Text style={st.linkTitle}>Your scoreboard link</Text>
                <Text style={st.hint}>Same link for every match. Add it once in Larix / OBS / PRISM as a web overlay.</Text>
                <Text style={st.link}>{fixed}</Text>
                <Button title="Copy link" small icon={<Copy color={C.white} size={16} />} onPress={() => void Clipboard.setStringAsync(fixed).then(() => Alert.alert("Copied"))} style={{ marginTop: 10 }} />
              </View>
            )}
            <View style={[st.card, { marginTop: 10 }]}>
              <Text style={st.linkTitle}>Link for this match only</Text>
              <Text style={st.link}>{overlay}</Text>
              <Button title="Copy" small kind="light" onPress={() => void Clipboard.setStringAsync(overlay).then(() => Alert.alert("Copied"))} style={{ marginTop: 10 }} />
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  gap: { marginTop: 10 },
  block: { marginTop: 20, marginBottom: 10, marginLeft: 4 },
  lockBox: { alignItems: "center", gap: 8, paddingVertical: 10 },
  lockIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.black, alignItems: "center", justifyContent: "center" },
  lockTitle: { fontSize: 18, fontWeight: "800", color: C.ink },
  lockText: { fontSize: 13, color: C.muted, textAlign: "center", maxWidth: 290 },
  okBox: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.purpleSoft, borderRadius: R.lg, padding: 14 },
  okText: { flex: 1, color: C.purpleDeep, fontWeight: "700" },
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, ...shadow },
  hint: { fontSize: 12, color: C.muted, marginTop: 8 },
  linkTitle: { fontSize: 15, fontWeight: "800", color: C.ink },
  link: { fontSize: 12, color: C.ink2, marginTop: 8, fontFamily: "monospace" },
});
