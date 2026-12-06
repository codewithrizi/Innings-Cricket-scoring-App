import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Check, Crown, Radio, Ticket } from "lucide-react-native";
import type { PurchasesStoreProduct } from "react-native-purchases";
import { buy, getPlan, loadProducts, MANAGE_SUBS_URL, restore, type Plan, type ProductKey } from "../src/billing";
import { useAuth } from "../src/auth";
import { Button, Caps, Empty, ErrorText, Header, Pill } from "../src/ui/kit";
import { C, R, shadow } from "../src/theme";

const PRO_PERKS = ["No ads anywhere", "Every poster design", "Squad, POTM and tournament posters in HD"];
const PLUS_PERKS = ["Everything in Pro", "Go Live on 200 matches a year", "Scoreboard on YouTube / Facebook streams"];

/** Pro, Pro Plus and Go Live tokens (prices come from Google Play for the user's country). */
export default function Pro() {
  const { match, t } = useLocalSearchParams<{ match?: string; t?: string }>();
  const { session } = useAuth();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [products, setProducts] = useState<Partial<Record<ProductKey, PurchasesStoreProduct>>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [p, prods] = await Promise.all([getPlan(), loadProducts()]);
    setPlan(p);
    setProducts(prods);
    setLoading(false);
  }, []);
  useEffect(() => {
    if (session) void load();
  }, [session, load]);

  const purchase = async (k: ProductKey) => {
    const p = products[k];
    if (!p) return setErr("This item isn't available yet.");
    setBusy(k);
    setErr(null);
    setOk(null);
    const r = await buy(p, t ?? null);
    setBusy(null);
    if (r.cancelled) return;
    if (!r.ok) return setErr(r.error ?? "Purchase failed.");
    if (r.plan) setPlan(r.plan);
    setOk("Thank you! Your purchase is active.");
    if (match && (k === "match" || k === "pass30" || k === "pass50" || k === "proPlusYearly")) setTimeout(() => router.replace(`/golive/${match}`), 900);
  };

  if (!session)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header title="Innings Pro" back />
        <Empty title="Sign in first" text="Purchases stay on your account, on any phone." action={<Button title="Sign in" onPress={() => router.push("/login")} style={{ marginTop: 14, alignSelf: "stretch" }} />} />
      </View>
    );

  const price = (k: ProductKey) => products[k]?.priceString ?? "—";

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Innings Pro" back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {plan?.pro && (
          <View style={st.active}>
            <Crown color={C.gold} size={22} />
            <View style={{ flex: 1 }}>
              <Text style={st.activeTitle}>{plan.proPlus ? "Pro Plus active" : "Pro active"}</Text>
              {plan.until && <Text style={st.activeSub}>Renews or ends {new Date(plan.until).toLocaleDateString()}</Text>}
              {plan.proPlus && <Text style={st.activeSub}>{plan.proPlusLeft} Go Live matches left this year</Text>}
            </View>
          </View>
        )}
        {ok && <Text style={st.ok}>{ok}</Text>}
        <ErrorText>{err}</ErrorText>

        <View style={[st.plan, st.planHero]}>
          <View style={st.planHead}>
            <Crown color={C.gold} size={22} />
            <Text style={[st.planTitle, { color: C.white }]}>Pro</Text>
          </View>
          {PRO_PERKS.map((x) => (
            <Perk key={x} text={x} light />
          ))}
          <View style={st.priceRow}>
            <PriceBtn label="Monthly" price={price("proMonthly")} busy={busy === "proMonthly"} onPress={() => void purchase("proMonthly")} light />
            <PriceBtn label="Yearly" price={price("proYearly")} busy={busy === "proYearly"} onPress={() => void purchase("proYearly")} light best />
          </View>
        </View>

        <View style={st.plan}>
          <View style={st.planHead}>
            <Radio color={C.red} size={20} />
            <Text style={st.planTitle}>Pro Plus</Text>
            <Pill label="GO LIVE" tone="red" />
          </View>
          {PLUS_PERKS.map((x) => (
            <Perk key={x} text={x} />
          ))}
          <View style={st.priceRow}>
            <PriceBtn label="Yearly" price={price("proPlusYearly")} busy={busy === "proPlusYearly"} onPress={() => void purchase("proPlusYearly")} />
          </View>
        </View>

        <Caps style={st.block}>Go Live tokens</Caps>
        {plan && <Text style={st.hint}>You have {plan.goLiveCredits} match tokens · {plan.trialsLeft} free trial matches left</Text>}
        <Token title="1 match" sub="Go Live on one match" price={price("match")} busy={busy === "match"} onPress={() => void purchase("match")} />
        <Token title="Tournament pass · 30 matches" sub="For one tournament or series" price={price("pass30")} busy={busy === "pass30"} onPress={() => void purchase("pass30")} />
        <Token title="Tournament pass · 50 matches" sub="For one tournament or series" price={price("pass50")} busy={busy === "pass50"} onPress={() => void purchase("pass50")} />

        {loading && <Text style={st.hint}>Loading prices…</Text>}
        <Button title="Restore purchases" kind="ghost" onPress={async () => setPlan((await restore()) ?? plan)} style={{ marginTop: 16 }} />
        {plan?.pro && <Button title="Manage subscription on Google Play" kind="ghost" onPress={() => void Linking.openURL(MANAGE_SUBS_URL)} />}
        <Text style={st.fine}>Subscriptions renew automatically until cancelled in Google Play. Prices include taxes for your country.</Text>
      </ScrollView>
    </View>
  );
}

function Perk({ text, light }: { text: string; light?: boolean }) {
  return (
    <View style={st.perk}>
      <Check color={light ? C.white : C.purple} size={16} />
      <Text style={[st.perkText, light && { color: "rgba(255,255,255,0.9)" }]}>{text}</Text>
    </View>
  );
}

function PriceBtn({ label, price, onPress, busy, light, best }: { label: string; price: string; onPress: () => void; busy?: boolean; light?: boolean; best?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={busy} style={({ pressed }) => [st.priceBtn, light ? { backgroundColor: C.white } : { backgroundColor: C.purple }, pressed && { opacity: 0.85 }, busy && { opacity: 0.6 }]}>
      {best && <Text style={st.best}>BEST VALUE</Text>}
      <Text style={[st.priceLabel, light ? { color: C.muted } : { color: "rgba(255,255,255,0.8)" }]}>{label}</Text>
      <Text style={[st.price, light ? { color: C.ink } : { color: C.white }]}>{busy ? "…" : price}</Text>
    </Pressable>
  );
}

function Token({ title, sub, price, onPress, busy }: { title: string; sub: string; price: string; onPress: () => void; busy?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={busy} style={({ pressed }) => [st.token, pressed && { opacity: 0.9 }]}>
      <Ticket color={C.purple} size={22} />
      <View style={{ flex: 1 }}>
        <Text style={st.tokenTitle}>{title}</Text>
        <Text style={st.tokenSub}>{sub}</Text>
      </View>
      <Text style={st.tokenPrice}>{busy ? "…" : price}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  active: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.goldSoft, borderRadius: R.lg, padding: 14, marginBottom: 12 },
  activeTitle: { fontSize: 16, fontWeight: "800", color: "#8A6200" },
  activeSub: { fontSize: 12, color: C.ink2, marginTop: 2 },
  ok: { backgroundColor: C.purpleSoft, color: C.purpleDeep, fontWeight: "700", padding: 10, borderRadius: R.sm, marginBottom: 8 },
  plan: { backgroundColor: C.white, borderRadius: R.xl, padding: 18, marginTop: 14, ...shadow },
  planHero: { backgroundColor: C.purple },
  planHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  planTitle: { fontSize: 24, fontWeight: "900", color: C.ink, flex: 1 },
  perk: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  perkText: { fontSize: 14, color: C.ink2, fontWeight: "600" },
  priceRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  priceBtn: { flex: 1, borderRadius: R.md, paddingVertical: 14, alignItems: "center" },
  priceLabel: { fontSize: 12, fontWeight: "700", letterSpacing: 0.5 },
  price: { fontSize: 20, fontWeight: "900", marginTop: 2 },
  best: { position: "absolute", top: -9, backgroundColor: C.gold, color: "#1a1405", fontSize: 9, fontWeight: "900", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: "hidden" },
  block: { marginTop: 24, marginBottom: 8, marginLeft: 4 },
  hint: { fontSize: 13, color: C.muted, marginBottom: 10, marginLeft: 4 },
  token: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.white, borderRadius: R.md, padding: 14, marginBottom: 8, ...shadow },
  tokenTitle: { fontSize: 15, fontWeight: "800", color: C.ink },
  tokenSub: { fontSize: 12, color: C.muted, marginTop: 1 },
  tokenPrice: { fontSize: 16, fontWeight: "900", color: C.purple },
  fine: { fontSize: 11, color: C.faint, textAlign: "center", marginTop: 10, lineHeight: 16 },
});
