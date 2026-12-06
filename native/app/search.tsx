import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { router } from "expo-router";
import { Search as SearchIcon } from "lucide-react-native";
import { api } from "../src/api";
import type { LiveCard } from "../src/types";
import MatchCard from "../src/ui/MatchCard";
import { Caps, Empty, Header } from "../src/ui/kit";
import { Avatar, Row, TeamBadge } from "../src/ui/bits";
import { C, R, shadow } from "../src/theme";

interface Res {
  tournaments: { id: string; title: string; city: string; _count: { teams: number } }[];
  entries: { id: string; name: string; shortName: string; primaryColor: string; logoUrl: string | null; tournament: { title: string } }[];
  clubs: { id: string; name: string; city: string; logoUrl: string | null; primaryColor: string; _count: { members: number } }[];
  matches: LiveCard[];
  teams: { id: string; code: string; name: string; shortName: string; city: string | null; logoUrl: string | null; primaryColor: string; _count: { players: number } }[];
  players: { playerCode: string; name: string | null; photo: string | null; city: string | null; playingRole: string | null }[];
}

export default function Search() {
  const [q, setQ] = useState("");
  const [r, setR] = useState<Res | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) return setR(null);
    const t = setTimeout(() => void api<Res>(`/api/native/search?q=${encodeURIComponent(q.trim())}`).then(setR).catch(() => undefined), 350);
    return () => clearTimeout(t);
  }, [q]);
  const empty = r && !r.tournaments.length && !r.entries.length && !r.clubs.length && !r.matches.length && !r.teams.length && !r.players.length;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Search" back>
        <View style={st.box}>
          <SearchIcon color={C.muted} size={18} />
          <TextInput autoFocus value={q} onChangeText={setQ} placeholder="Players, teams, tournaments, clubs" placeholderTextColor={C.faint} style={st.input} />
        </View>
      </Header>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {empty && <Empty title={`Nothing found for "${q}"`} />}
        {!!r?.players.length && <Caps style={st.block}>Players</Caps>}
        {r?.players.map((p) => (
          <Row key={p.playerCode} left={<Avatar uri={p.photo} name={p.name} />} title={p.name ?? p.playerCode} sub={`@${p.playerCode}${p.city ? ` · ${p.city}` : ""}`} onPress={() => router.push(`/player/${p.playerCode}`)} />
        ))}
        {!!r?.teams.length && <Caps style={st.block}>Teams</Caps>}
        {r?.teams.map((t) => (
          <Row key={t.id} left={<TeamBadge name={t.name} short={t.shortName} logo={t.logoUrl} color={t.primaryColor} />} title={t.name} sub={`${t.code} · ${t._count.players} players`} onPress={() => router.push(`/squad/${t.id}`)} />
        ))}
        {!!r?.tournaments.length && <Caps style={st.block}>Tournaments</Caps>}
        {r?.tournaments.map((t) => (
          <Row key={t.id} left={<TeamBadge name={t.title} color={C.purple} />} title={t.title} sub={`${t.city} · ${t._count.teams} teams`} onPress={() => router.push(`/tournament/${t.id}`)} />
        ))}
        {!!r?.entries.length && <Caps style={st.block}>Tournament teams</Caps>}
        {r?.entries.map((t) => (
          <Row key={t.id} left={<TeamBadge name={t.name} short={t.shortName} logo={t.logoUrl} color={t.primaryColor} />} title={t.name} sub={t.tournament.title} onPress={() => router.push(`/entry/${t.id}`)} />
        ))}
        {!!r?.clubs.length && <Caps style={st.block}>Clubs</Caps>}
        {r?.clubs.map((c) => (
          <Row key={c.id} left={<TeamBadge name={c.name} logo={c.logoUrl} color={c.primaryColor} />} title={c.name} sub={`${c.city} · ${c._count.members} members`} onPress={() => router.push(`/club/${c.id}`)} />
        ))}
        {!!r?.matches.length && <Caps style={st.block}>Matches</Caps>}
        {r?.matches.map((m) => (
          <MatchCard key={m.id} m={m} />
        ))}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  box: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.white, borderRadius: R.md, paddingHorizontal: 14, marginTop: 10, ...shadow },
  input: { flex: 1, paddingVertical: 13, fontSize: 16, color: C.ink },
  block: { marginTop: 18, marginBottom: 10, marginLeft: 4 },
});
