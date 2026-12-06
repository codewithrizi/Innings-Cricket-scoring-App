import type { ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { ChevronLeft } from "lucide-react-native";
import { router } from "expo-router";
import { C, R, caps, shadow } from "../theme";
import type { BallRecord } from "../shared/scoring-engine";

export function tap() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/** Round white back button, like the reference design */
export function BackButton() {
  return (
    <Pressable hitSlop={10} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={({ pressed }) => [s.roundBtn, pressed && { opacity: 0.8 }]}>
      <ChevronLeft color={C.purple} size={24} />
    </Pressable>
  );
}

export function RoundButton({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  return (
    <Pressable hitSlop={10} onPress={onPress} style={({ pressed }) => [s.roundBtn, pressed && { opacity: 0.8 }]}>
      {children}
    </Pressable>
  );
}

/** Light top bar: back button, centred title, optional right button. `large` = big left title for tab screens. */
export function Header({ title, subtitle, back, right, children, large }: { title?: string; subtitle?: string; back?: boolean; right?: ReactNode; children?: ReactNode; large?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: insets.top + 8 }]}>
      {large ? (
        <View style={s.largeRow}>
          <View style={{ flex: 1 }}>
            {title ? <Text style={s.largeTitle}>{title}</Text> : null}
            {subtitle ? <Text style={s.headerSub}>{subtitle}</Text> : null}
          </View>
          {right}
        </View>
      ) : (
        <View style={s.headerRow}>
          <View style={s.side}>{back ? <BackButton /> : null}</View>
          <View style={{ flex: 1, alignItems: "center" }}>
            {title ? (
              <Text style={s.headerTitle} numberOfLines={1}>
                {title}
              </Text>
            ) : null}
            {subtitle ? (
              <Text style={s.headerSub} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          <View style={[s.side, { alignItems: "flex-end" }]}>{right}</View>
        </View>
      )}
      {children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Caps({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[caps, style]}>{children}</Text>;
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={s.sectionRow}>
      <Caps>{children}</Caps>
      {right}
    </View>
  );
}

/** Small rounded label: "CRR 3.00", "RRR 12.64", "NEED 59 in 28" */
export function Pill({ label, value, tone = "grey" }: { label: string; value?: string | number; tone?: "grey" | "purple" | "gold" | "red" | "blue" | "dark" }) {
  const bg = { grey: "#EDEDF2", purple: C.purpleSoft, gold: C.goldSoft, red: C.redSoft, blue: C.blueSoft, dark: C.black }[tone];
  const fg = { grey: C.ink2, purple: C.purple, gold: "#8A6200", red: C.red, blue: C.blue, dark: C.white }[tone];
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={[s.pillText, { color: fg }]}>
        {label}
        {value !== undefined ? <Text style={{ fontWeight: "800" }}>{`  ${value}`}</Text> : null}
      </Text>
    </View>
  );
}

/** Options in a rounded track (Innings 1 | Innings 2). */
export function Segmented({ options, value, onChange }: { options: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <View style={s.seg}>
      {options.map((o, i) => (
        <Pressable key={`${o}-${i}`} onPress={() => (tap(), onChange(i))} style={[s.segItem, value === i && s.segOn]}>
          <Text style={[s.segText, value === i && { color: C.ink, fontWeight: "700" }]} numberOfLines={1}>
            {o}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** One delivery as a circle: outlined for runs, red for wickets, purple for sixes, blue for fours. */
export function BallCircle({ b, size = 34 }: { b: BallRecord | null; size?: number }) {
  if (!b) return <View style={[s.ball, { width: size, height: size, borderRadius: size / 2, borderStyle: "dashed", borderColor: C.faint }]} />;
  const six = b.batRuns === 6 && !b.isWicket;
  const four = b.isBoundary && b.batRuns === 4 && !b.isWicket;
  const extra = b.extra !== "NONE" && !b.isWicket;
  const bg = b.isWicket ? C.red : six ? C.purple : four ? C.blue : extra ? C.goldSoft : C.white;
  const border = b.isWicket ? C.red : six ? C.purple : four ? C.blue : extra ? C.gold : C.ink;
  const fg = b.isWicket || six || four ? C.white : extra ? "#8A6200" : C.ink;
  return (
    <View style={[s.ball, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, borderColor: border }]}>
      <Text style={[s.ballText, { color: fg, fontSize: b.label.length > 2 ? 10 : 12 }]} numberOfLines={1}>
        {b.isWicket ? "W" : b.label}
      </Text>
    </View>
  );
}

type BtnKind = "primary" | "dark" | "light" | "danger" | "ghost" | "gold";

export function Button({ title, onPress, kind = "primary", icon, disabled, loading, style, small }: { title: string; onPress?: () => void; kind?: BtnKind; icon?: ReactNode; disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle>; small?: boolean }) {
  const bg = { primary: C.purple, dark: C.black, light: C.white, danger: C.red, ghost: "transparent", gold: C.gold }[kind];
  const fg = kind === "light" || kind === "ghost" ? C.ink : kind === "gold" ? "#1a1405" : C.white;
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, kind === "light" && s.btnLight, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon}
      <Text style={[s.btnText, small && { fontSize: 14 }, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, active, onPress, disabled, hint }: { label: string; active?: boolean; onPress?: () => void; disabled?: boolean; hint?: string }) {
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={[s.chip, active && s.chipOn, disabled && { opacity: 0.35 }]}
    >
      <Text style={[s.chipText, active && { color: C.purple }]} numberOfLines={1}>
        {label}
      </Text>
      {hint ? (
        <Text style={s.chipHint} numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label?: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={C.faint} style={[s.input, style]} {...rest} />
    </View>
  );
}

export function Stepper({ value, onChange, min = 1, max = 100, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label?: string }) {
  return (
    <View style={s.stepRow}>
      {label ? <Text style={[s.label, { flex: 1, marginBottom: 0 }]}>{label}</Text> : null}
      <Pressable style={s.stepBtn} onPress={() => (tap(), onChange(Math.max(min, value - 1)))}>
        <Text style={s.stepSign}>−</Text>
      </Pressable>
      <Text style={s.stepValue}>{value}</Text>
      <Pressable style={s.stepBtn} onPress={() => (tap(), onChange(Math.min(max, value + 1)))}>
        <Text style={s.stepSign}>+</Text>
      </Pressable>
    </View>
  );
}

/** Bottom sheet for choices during scoring. */
export function Sheet({ open, title, subtitle, onClose, children }: { open: boolean; title: string; subtitle?: string; onClose?: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <Pressable style={s.backdrop} onPress={onClose} />
        <View style={[s.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={s.grabber} />
          <Text style={s.sheetTitle}>{title}</Text>
          {subtitle ? <Text style={s.sheetSub}>{subtitle}</Text> : null}
          <ScrollView style={{ maxHeight: 540 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 14 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Grid({ children }: { children: ReactNode }) {
  return <View style={s.grid}>{children}</View>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <Text style={s.error}>{children}</Text>;
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <View style={s.empty}>
      {icon}
      <Text style={s.emptyTitle}>{title}</Text>
      {text ? <Text style={s.emptyText}>{text}</Text> : null}
      {action}
    </View>
  );
}

export const s = StyleSheet.create({
  header: { backgroundColor: C.bg, paddingHorizontal: 16, paddingBottom: 12 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 },
  side: { minWidth: 52 },
  roundBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.white, alignItems: "center", justifyContent: "center", ...shadow },
  headerTitle: { color: C.ink, fontSize: 17, fontWeight: "700", letterSpacing: 0.3 },
  headerSub: { color: C.muted, fontSize: 12, marginTop: 2 },
  largeRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 6 },
  largeTitle: { color: C.ink, fontSize: 30, fontWeight: "900", letterSpacing: -0.8 },
  card: { backgroundColor: C.card, borderRadius: R.lg, padding: 16, ...shadow },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 24, marginBottom: 10, paddingHorizontal: 4 },
  pill: { borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 6 },
  pillText: { fontSize: 13, fontWeight: "600", letterSpacing: 0.3 },
  seg: { flexDirection: "row", backgroundColor: "#E7E6EE", borderRadius: R.pill, padding: 4 },
  segItem: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: R.pill },
  segOn: { backgroundColor: C.white, ...shadow },
  segText: { fontSize: 14, color: C.ink2, fontWeight: "500" },
  ball: { borderWidth: 1.6, alignItems: "center", justifyContent: "center" },
  ballText: { fontWeight: "800" },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: R.md, paddingVertical: 15, paddingHorizontal: 18 },
  btnSmall: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: R.sm },
  btnLight: { borderWidth: 1, borderColor: C.border },
  btnText: { fontSize: 16, fontWeight: "700" },
  chip: { flexGrow: 1, flexBasis: "45%", borderWidth: 1.5, borderColor: C.border, backgroundColor: C.white, borderRadius: R.md, paddingVertical: 12, paddingHorizontal: 12, alignItems: "center" },
  chipOn: { borderColor: C.purple, backgroundColor: C.purpleSoft },
  chipText: { fontSize: 15, fontWeight: "700", color: C.ink },
  chipHint: { fontSize: 11, color: C.muted, marginTop: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  label: { fontSize: 13, fontWeight: "700", color: C.ink2, marginBottom: 6 },
  input: { backgroundColor: C.white, borderWidth: 1.5, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: C.ink },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  stepBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.purpleSoft, alignItems: "center", justifyContent: "center" },
  stepSign: { fontSize: 22, fontWeight: "700", color: C.purple },
  stepValue: { minWidth: 36, textAlign: "center", fontSize: 20, fontWeight: "800", color: C.ink },
  backdrop: { flex: 1, backgroundColor: "rgba(11,11,18,0.45)" },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 18, paddingTop: 10 },
  grabber: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: C.faint, marginBottom: 12 },
  sheetTitle: { fontSize: 21, fontWeight: "800", color: C.ink },
  sheetSub: { fontSize: 13, color: C.muted, marginTop: 3 },
  error: { backgroundColor: C.redSoft, color: C.red, fontWeight: "600", fontSize: 13, padding: 10, borderRadius: R.sm, marginTop: 10 },
  empty: { alignItems: "center", padding: 28, gap: 6 },
  emptyTitle: { fontSize: 17, fontWeight: "800", color: C.ink, marginTop: 6, textAlign: "center" },
  emptyText: { fontSize: 14, color: C.muted, textAlign: "center", lineHeight: 20 },
});
