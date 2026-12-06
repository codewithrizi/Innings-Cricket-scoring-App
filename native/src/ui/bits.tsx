import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { ChevronRight } from "lucide-react-native";
import { C, R, shadow } from "../theme";

/** Team logo, or its short name on its colour. */
export function TeamBadge({ name, short, logo, color, size = 40 }: { name?: string; short?: string | null; logo?: string | null; color?: string | null; size?: number }) {
  if (logo) return <Image source={{ uri: logo }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.purpleSoft }} />;
  const label = (short || name || "?").slice(0, 3).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color || C.purple, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: C.white, fontWeight: "900", fontSize: size * 0.3 }}>{label}</Text>
    </View>
  );
}

export function Avatar({ uri, name, size = 44 }: { uri?: string | null; name?: string | null; size?: number }) {
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.purpleSoft }} />;
  const initials = (name ?? "?")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.purpleSoft, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: C.purple, fontWeight: "800", fontSize: size * 0.36 }}>{initials}</Text>
    </View>
  );
}

/** White rounded row with a left visual, title, subtitle and chevron. */
export function Row({ left, title, sub, right, onPress }: { left?: ReactNode; title: string; sub?: string | null; right?: ReactNode; onPress?: () => void }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={({ pressed }) => [st.row, pressed && { opacity: 0.88 }]}>
      {left}
      <View style={{ flex: 1 }}>
        <Text style={st.title} numberOfLines={1}>
          {title}
        </Text>
        {sub ? (
          <Text style={st.sub} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      {right}
      {onPress ? <ChevronRight color={C.faint} size={20} /> : null}
    </Pressable>
  );
}

export function StatBox({ label, value, accent }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <View style={st.box}>
      <Text style={[st.boxValue, accent && { color: C.purple }]}>{value}</Text>
      <Text style={st.boxLabel}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.white, borderRadius: R.md, padding: 14, marginBottom: 8, ...shadow },
  title: { fontSize: 16, fontWeight: "700", color: C.ink },
  sub: { fontSize: 13, color: C.muted, marginTop: 2 },
  box: { flex: 1, backgroundColor: C.white, borderRadius: R.md, paddingVertical: 14, paddingHorizontal: 12, ...shadow },
  boxValue: { fontSize: 22, fontWeight: "900", color: C.ink, letterSpacing: -0.5 },
  boxLabel: { fontSize: 11, color: C.muted, fontWeight: "700", letterSpacing: 1, marginTop: 2, textTransform: "uppercase" },
});
