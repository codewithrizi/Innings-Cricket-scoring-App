import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeftRight, CloudOff, Cloud, ListOrdered, Undo2 } from "lucide-react-native";
import { isUploading, loadMatch, onSyncChange, saveMatch, type StoredMatch } from "../../src/matches";
import {
  Keypad,
  availableBatters,
  bowlerOptions,
  currentInnings,
  maxWickets,
  replay,
  scoreboard,
  tryApply,
  undoLastBall,
  type BallRecord,
  type DismissalType,
  type MatchState,
  type ScoringEvent,
  type TeamSetup,
} from "../../src/shared/scoring-engine";
import { Button, Chip, ErrorText, Grid, Header, Label, Sheet, tap } from "../../src/ui/kit";
import { C, R } from "../../src/theme";

const DISMISSALS: { value: DismissalType; label: string }[] = [
  { value: "BOWLED", label: "Bowled" },
  { value: "CAUGHT", label: "Caught" },
  { value: "RUN_OUT", label: "Run out" },
  { value: "LBW", label: "LBW" },
  { value: "STUMPED", label: "Stumped" },
  { value: "HIT_WICKET", label: "Hit wicket" },
  { value: "RETIRED_HURT", label: "Retired hurt" },
  { value: "NET_CATCH", label: "Net catch" },
];
const GULLY_DISMISSALS: { value: DismissalType; label: string }[] = [
  { value: "BOWLED", label: "Bowled" },
  { value: "CAUGHT", label: "Caught" },
  { value: "WALL_CATCH", label: "Wall catch (1 hand)" },
  { value: "STUMPED", label: "Stumped" },
  { value: "BODY_HIT", label: "Body hit" },
  { value: "RUN_OUT", label: "Run out" },
  { value: "RETIRED_HURT", label: "Retired hurt" },
];

type ExtraKind = "WIDE" | "NO_BALL" | "BYE" | "LEG_BYE";

const teamOf = (state: MatchState, id: string): TeamSetup => (state.setup.teamA.id === id ? state.setup.teamA : state.setup.teamB);

export default function Score() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [match, setMatch] = useState<StoredMatch | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<null | "wicket" | ExtraKind | "bowler">(null);
  const [, bump] = useState(0);

  useEffect(() => {
    void loadMatch(id).then(setMatch);
  }, [id]);
  useEffect(() => onSyncChange((x) => x === id && void loadMatch(id).then((m) => (m && setMatch((cur) => (cur ? { ...cur, synced: m.synced, handedOver: m.handedOver } : m)), bump((n) => n + 1)))), [id]);

  const state = useMemo(() => {
    if (!match) return null;
    try {
      return replay(match.setup, match.events);
    } catch {
      return null;
    }
  }, [match]);

  const commit = useCallback(
    async (ev: ScoringEvent) => {
      if (!match || match.handedOver) return;
      const r = tryApply(match.setup, match.events, ev);
      if (!r.ok) return setError(r.error);
      setError(null);
      setSheet(null);
      tap();
      const saved = await saveMatch({ ...match, events: r.events });
      setMatch(saved);
    },
    [match],
  );

  const undo = useCallback(() => {
    if (!match || match.events.length === 0) return;
    Alert.alert("Undo last ball?", "The last ball will be removed.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Undo",
        style: "destructive",
        onPress: async () => {
          setError(null);
          setSheet(null);
          setMatch(await saveMatch({ ...match, events: undoLastBall(match.events) }));
        },
      },
    ]);
  }, [match]);

  if (match === undefined) return <ActivityIndicator style={{ flex: 1 }} color={C.green} />;
  if (!match || !state)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Match" back />
        <Text style={{ padding: 20, color: C.muted }}>This match isn't on this phone.</Text>
      </View>
    );

  const inn = currentInnings(state);
  const sb = scoreboard(state);
  const single = !!state.setup.rules.singleBatter;
  const bpo = state.setup.rules.ballsPerOver;
  const readOnly = !!match.handedOver;
  const inPlay = state.phase === "IN_PLAY" && !readOnly;

  return (
    <View style={{ flex: 1, backgroundColor: C.canvas }}>
      <Header
        back
        title={`${sb.battingTeam.name}`}
        subtitle={state.setup.title}
        right={
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <SyncBadge match={match} />
            <Pressable hitSlop={10} onPress={() => router.push(`/scorecard/${id}`)}>
              <ListOrdered color={C.white} size={22} />
            </Pressable>
          </View>
        }
      >
        <View style={st.scoreRow}>
          <Text style={st.score}>
            {sb.runs}
            <Text style={st.scoreW}>/{sb.wickets}</Text>
          </Text>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={st.overs}>
              {sb.overs}
              <Text style={st.oversMax}> / {sb.maxOvers} ov</Text>
            </Text>
            <Text style={st.crr}>CRR {sb.crr.toFixed(2)}</Text>
          </View>
        </View>
        {sb.required && sb.target !== null ? (
          <Text style={st.target}>
            Need {sb.required.runs} from {sb.required.balls} balls · RRR {sb.required.rrr.toFixed(2)}
          </Text>
        ) : state.currentInningsIndex === 0 && inn.legalBalls > 0 ? (
          <Text style={st.target}>Projected {sb.projected}</Text>
        ) : null}
        {sb.freeHit && <Text style={st.freeHit}>FREE HIT</Text>}
      </Header>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 20 }}>
        {readOnly && <Text style={st.banner}>Scoring moved to another phone. This phone can only view.</Text>}

        <View style={st.panel}>
          <BatterLine b={sb.striker} on />
          {!single && <BatterLine b={sb.nonStriker} />}
          <View style={st.divider} />
          <View style={st.lineRow}>
            <Text style={[st.lineName, { color: C.muted }]} numberOfLines={1}>
              {sb.bowler ? sb.bowler.name : "Bowler"}
            </Text>
            {sb.bowler && (
              <Text style={st.lineFig}>
                {Math.floor(sb.bowler.legalBalls / bpo)}.{sb.bowler.legalBalls % bpo}-{sb.bowler.maidens}-{sb.bowler.runs}-{sb.bowler.wickets}
              </Text>
            )}
          </View>
          <View style={st.over}>
            {sb.thisOver.length === 0 ? <Text style={st.overEmpty}>New over</Text> : sb.thisOver.map((b) => <BallDot key={b.sequence} b={b} />)}
          </View>
          <Text style={st.partner}>
            Partnership {sb.partnership.runs} ({sb.partnership.balls}) · Extras {sb.extrasTotal}
          </Text>
        </View>

        {state.phase === "COMPLETED" && (
          <View style={st.result}>
            <Text style={st.resultTitle}>Match finished</Text>
            <Text style={st.resultText}>{state.result?.summary}</Text>
            <Button title="Full scorecard" kind="dark" onPress={() => router.replace(`/scorecard/${id}`)} style={{ marginTop: 12 }} />
          </View>
        )}

        <ErrorText>{error}</ErrorText>
      </ScrollView>

      {/* Keypad */}
      <View style={[st.pad, { paddingBottom: insets.bottom + 10 }]}>
        <View style={st.padRow}>
          {[0, 1, 2, 3].map((n) => (
            <Key key={n} label={`${n}`} disabled={!inPlay} onPress={() => void commit(Keypad.runs(n as 0 | 1 | 2 | 3))} />
          ))}
        </View>
        <View style={st.padRow}>
          <Key label="4" tone="four" disabled={!inPlay} onPress={() => void commit(Keypad.runs(4))} />
          {single && state.setup.rules.sixIsOut ? (
            <Key label="6 OUT" tone="out" disabled={!inPlay} onPress={() => inn.strikerId && void commit(Keypad.sixOut(inn.strikerId, availableBatters(state)[0]?.id ?? null))} />
          ) : (
            <Key label="6" tone="six" disabled={!inPlay} onPress={() => void commit(Keypad.runs(6))} />
          )}
          <Key label="Wd" tone="extra" disabled={!inPlay} onPress={() => setSheet("WIDE")} />
          <Key label="Nb" tone="extra" disabled={!inPlay} onPress={() => setSheet("NO_BALL")} />
        </View>
        <View style={st.padRow}>
          <Key label="Bye" tone="extra" disabled={!inPlay || !state.setup.rules.extras.byesAllowed} onPress={() => setSheet("BYE")} />
          <Key label="LB" tone="extra" disabled={!inPlay || !state.setup.rules.extras.legByesAllowed} onPress={() => setSheet("LEG_BYE")} />
          <Key label="OUT" tone="out" disabled={!inPlay} onPress={() => setSheet("wicket")} />
          <Key icon={<Undo2 color={C.ink} size={22} />} label="Undo" small disabled={readOnly || match.events.length === 0} onPress={undo} />
        </View>
        {!single && (
          <View style={st.padTools}>
            <Pressable disabled={!inPlay} onPress={() => void commit({ kind: "SWAP_STRIKE" })} style={[st.tool, !inPlay && { opacity: 0.4 }]}>
              <ArrowLeftRight color={C.navy} size={16} />
              <Text style={st.toolText}>Swap strike</Text>
            </Pressable>
            <Pressable disabled={!inPlay} onPress={() => setSheet("bowler")} style={[st.tool, !inPlay && { opacity: 0.4 }]}>
              <Text style={st.toolText}>Change bowler</Text>
            </Pressable>
          </View>
        )}
      </View>

      {!readOnly && (
        <>
          <OpenersSheet state={state} open={state.phase === "AWAITING_OPENERS" || state.phase === "INNINGS_BREAK"} onStart={(ev) => void commit(ev)} />
          <BowlerSheet state={state} open={state.phase === "AWAITING_BOWLER" || sheet === "bowler"} onPick={(bowlerId) => void commit({ kind: "SET_BOWLER", bowlerId })} onClose={sheet === "bowler" ? () => setSheet(null) : undefined} />
          <BatterSheet state={state} open={state.phase === "AWAITING_BATTER"} onPick={(incomingId) => void commit({ kind: "REPLACE_BATTER", outgoingId: "", incomingId })} />
          <WicketSheet state={state} open={sheet === "wicket"} onClose={() => setSheet(null)} onConfirm={(ev) => void commit(ev)} />
          <ExtraSheet kind={sheet === "WIDE" || sheet === "NO_BALL" || sheet === "BYE" || sheet === "LEG_BYE" ? sheet : null} single={single} onClose={() => setSheet(null)} onConfirm={(ev) => void commit(ev)} />
          <Sheet open={state.phase === "TIE_DECISION"} title="It's a tie!" subtitle="Play a super over, or keep the tie.">
            <Button title="Play super over" onPress={() => void commit({ kind: "SUPER_OVER" })} />
            <Button title="Accept the tie" kind="light" onPress={() => void commit({ kind: "ACCEPT_TIE" })} style={{ marginTop: 10 }} />
            <Button title="Undo last ball" kind="ghost" onPress={undo} style={{ marginTop: 6 }} />
          </Sheet>
        </>
      )}
    </View>
  );
}

function SyncBadge({ match }: { match: StoredMatch }) {
  if (match.events.length === 0) return null;
  if (match.synced) return <Cloud color={C.mint} size={20} />;
  return isUploading(match.setup.matchId) ? <ActivityIndicator color={C.mint} size="small" /> : <CloudOff color="rgba(255,255,255,0.6)" size={20} />;
}

function BatterLine({ b, on }: { b: { name: string; runs: number; balls: number; fours: number; sixes: number } | null; on?: boolean }) {
  return (
    <View style={st.lineRow}>
      <Text style={[st.lineName, on && { color: C.ink }]} numberOfLines={1}>
        {b ? b.name : "—"}
        {on && b ? " *" : ""}
      </Text>
      {b && (
        <Text style={st.lineFig}>
          <Text style={{ fontWeight: "800", color: C.ink }}>{b.runs}</Text> ({b.balls}) · {b.fours}×4 {b.sixes}×6
        </Text>
      )}
    </View>
  );
}

function BallDot({ b }: { b: BallRecord }) {
  const bg = b.isWicket ? C.red : b.batRuns === 6 || (b.isBoundary && b.batRuns >= 6) ? "#7C3AED" : b.isBoundary ? C.blue : b.extra !== "NONE" ? C.gold : b.totalRuns === 0 ? C.canvas : C.navy3;
  const fg = b.totalRuns === 0 && !b.isWicket && b.extra === "NONE" ? C.ink : C.white;
  return (
    <View style={[st.ballDot, { backgroundColor: bg }]}>
      <Text style={[st.ballText, { color: fg }]} numberOfLines={1}>
        {b.label}
      </Text>
    </View>
  );
}

function Key({ label, onPress, disabled, tone, icon, small }: { label: string; onPress: () => void; disabled?: boolean; tone?: "four" | "six" | "extra" | "out"; icon?: ReactNode; small?: boolean }) {
  const bg = tone === "four" ? C.blue : tone === "six" ? "#7C3AED" : tone === "out" ? C.red : tone === "extra" ? "#FEF3C7" : C.white;
  const fg = tone === "four" || tone === "six" || tone === "out" ? C.white : tone === "extra" ? "#92400E" : C.ink;
  return (
    <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [st.key, { backgroundColor: bg, opacity: disabled ? 0.35 : pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
      {icon}
      <Text style={[st.keyText, { color: fg }, (small || label.length > 3) && { fontSize: 15 }]}>{label}</Text>
    </Pressable>
  );
}

function OpenersSheet({ state, open, onStart }: { state: MatchState; open: boolean; onStart: (ev: ScoringEvent) => void }) {
  const inn = currentInnings(state);
  const bat = teamOf(state, inn.battingTeamId);
  const bowl = teamOf(state, inn.bowlingTeamId);
  const single = !!state.setup.rules.singleBatter;
  const [striker, setStriker] = useState<string | null>(null);
  const [non, setNon] = useState<string | null>(null);
  const [bowler, setBowler] = useState<string | null>(null);
  useEffect(() => {
    setStriker(null);
    setNon(null);
    setBowler(null);
  }, [open, inn.number]);
  const first = state.innings[0];
  const ready = striker && bowler && (single || (non && non !== striker));
  return (
    <Sheet open={open} title={state.currentInningsIndex === 0 ? "Openers" : "Second innings"} subtitle={state.currentInningsIndex > 0 && inn.target ? `${bat.name} need ${inn.target} to win (${first.runs}/${first.wickets} in the 1st innings)` : `${bat.name} bat first`}>
      <Label>{single ? "First batter" : "Striker"}</Label>
      <Grid>
        {bat.players.map((p) => (
          <Chip key={p.id} label={p.name} active={striker === p.id} disabled={non === p.id} onPress={() => setStriker(p.id)} />
        ))}
      </Grid>
      {!single && (
        <>
          <View style={{ height: 14 }} />
          <Label>Non-striker</Label>
          <Grid>
            {bat.players.map((p) => (
              <Chip key={p.id} label={p.name} active={non === p.id} disabled={striker === p.id} onPress={() => setNon(p.id)} />
            ))}
          </Grid>
        </>
      )}
      <View style={{ height: 14 }} />
      <Label>Opening bowler ({bowl.name})</Label>
      <Grid>
        {bowl.players.map((p) => (
          <Chip key={p.id} label={p.name} active={bowler === p.id} onPress={() => setBowler(p.id)} />
        ))}
      </Grid>
      <Button title="Start innings" disabled={!ready} onPress={() => ready && onStart({ kind: "START_INNINGS", strikerId: striker!, nonStrikerId: single ? null : non, bowlerId: bowler! })} style={{ marginTop: 18 }} />
    </Sheet>
  );
}

function BowlerSheet({ state, open, onPick, onClose }: { state: MatchState; open: boolean; onPick: (id: string) => void; onClose?: () => void }) {
  const opts = bowlerOptions(state);
  return (
    <Sheet open={open} title="Next bowler" subtitle="Who bowls this over?" onClose={onClose}>
      <Grid>
        {opts.map((o) => (
          <Chip key={o.player.id} label={o.player.name} hint={o.reason ?? `${o.oversBowled} ov`} disabled={!o.eligible} onPress={() => onPick(o.player.id)} />
        ))}
      </Grid>
    </Sheet>
  );
}

function BatterSheet({ state, open, onPick }: { state: MatchState; open: boolean; onPick: (id: string) => void }) {
  const avail = availableBatters(state);
  return (
    <Sheet open={open} title="Next batter" subtitle="Who comes in?">
      <Grid>
        {avail.map((p) => (
          <Chip key={p.id} label={p.name} onPress={() => onPick(p.id)} />
        ))}
      </Grid>
    </Sheet>
  );
}

function WicketSheet({ state, open, onClose, onConfirm }: { state: MatchState; open: boolean; onClose: () => void; onConfirm: (ev: ScoringEvent) => void }) {
  const inn = currentInnings(state);
  const single = !!state.setup.rules.singleBatter;
  const bowl = teamOf(state, inn.bowlingTeamId);
  const [type, setType] = useState<DismissalType | null>(null);
  const [outId, setOutId] = useState<string | null>(null);
  const [fielder, setFielder] = useState<string | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [runs, setRuns] = useState(0);
  useEffect(() => {
    if (open) {
      setType(null);
      setOutId(inn.strikerId);
      setFielder(null);
      setNext(null);
      setRuns(0);
    }
  }, [open, inn.strikerId]);

  const avail = availableBatters(state);
  const wicketsAfter = inn.wickets + (type === "RETIRED_HURT" ? 0 : 1);
  const inningsEnds = wicketsAfter >= maxWickets(state, inn) || avail.length === 0;
  const needsFielder = type === "CAUGHT" || type === "RUN_OUT" || type === "STUMPED" || type === "WALL_CATCH";
  const blocked: DismissalType[] = inn.freeHitPending ? ["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET", "NET_CATCH"] : [];
  const striker = inn.strikerId ? inn.batters[inn.strikerId] : null;
  const non = inn.nonStrikerId ? inn.batters[inn.nonStrikerId] : null;
  const ready = type && outId && (!needsFielder || fielder || type === "RUN_OUT") && (inningsEnds || next);

  return (
    <Sheet open={open} title="Wicket" subtitle={inn.freeHitPending ? "Free hit: only a run out is possible" : "How was the batter out?"} onClose={onClose}>
      <Grid>
        {(single ? GULLY_DISMISSALS : DISMISSALS)
          .filter((d) => d.value !== "NET_CATCH" || state.setup.rules.local.netCatchOut)
          .map((d) => (
            <Chip
              key={d.value}
              label={d.label}
              active={type === d.value}
              disabled={blocked.includes(d.value)}
              onPress={() => {
                setType(d.value);
                if (d.value !== "RUN_OUT" && d.value !== "RETIRED_HURT") setOutId(inn.strikerId);
              }}
            />
          ))}
      </Grid>

      {(type === "RUN_OUT" || type === "RETIRED_HURT") && striker && non && (
        <>
          <View style={{ height: 14 }} />
          <Label>Who is out?</Label>
          <Grid>
            <Chip label={striker.name} hint="Striker" active={outId === striker.id} onPress={() => setOutId(striker.id)} />
            <Chip label={non.name} hint="Non-striker" active={outId === non.id} onPress={() => setOutId(non.id)} />
          </Grid>
        </>
      )}

      {type === "RUN_OUT" && !single && (
        <>
          <View style={{ height: 14 }} />
          <Label>Runs completed before the run out</Label>
          <Grid>
            {[0, 1, 2, 3].map((n) => (
              <Chip key={n} label={`${n}`} active={runs === n} onPress={() => setRuns(n)} />
            ))}
          </Grid>
        </>
      )}

      {needsFielder && (
        <>
          <View style={{ height: 14 }} />
          <Label>{type === "STUMPED" ? "Wicket-keeper" : "Fielder"}</Label>
          <Grid>
            {bowl.players.map((p) => (
              <Chip key={p.id} label={p.name} active={fielder === p.id} onPress={() => setFielder(p.id)} />
            ))}
          </Grid>
        </>
      )}

      {!inningsEnds && type && (
        <>
          <View style={{ height: 14 }} />
          <Label>Next batter</Label>
          <Grid>
            {avail.map((p) => (
              <Chip key={p.id} label={p.name} active={next === p.id} onPress={() => setNext(p.id)} />
            ))}
          </Grid>
        </>
      )}
      {inningsEnds && type && <Text style={st.note}>This wicket ends the innings.</Text>}

      <Button
        title="Confirm wicket"
        kind="danger"
        disabled={!ready}
        onPress={() => type && outId && onConfirm(Keypad.wicket(type, outId, inningsEnds ? null : next, fielder ?? undefined, type === "RUN_OUT" ? runs : 0))}
        style={{ marginTop: 18 }}
      />
    </Sheet>
  );
}

function ExtraSheet({ kind, single, onClose, onConfirm }: { kind: ExtraKind | null; single: boolean; onClose: () => void; onConfirm: (ev: ScoringEvent) => void }) {
  const title = kind === "WIDE" ? "Wide" : kind === "NO_BALL" ? "No ball" : kind === "BYE" ? "Byes" : "Leg byes";
  const sub = kind === "WIDE" ? "Extra runs the batters ran (penalty is added)" : kind === "NO_BALL" ? "Runs off the bat on the no ball" : "How many runs?";
  const options = kind === "NO_BALL" ? (single ? [0, 1, 4] : [0, 1, 2, 3, 4, 6]) : kind === "WIDE" ? [0, 1, 2, 3, 4] : [1, 2, 3, 4];
  return (
    <Sheet open={!!kind} title={title} subtitle={sub} onClose={onClose}>
      <Grid>
        {options.map((n) => (
          <Chip
            key={n}
            label={kind === "WIDE" ? (n === 0 ? "Wide" : `Wd + ${n}`) : kind === "NO_BALL" ? (n === 0 ? "No ball" : `Nb + ${n}`) : `${n}`}
            onPress={() => {
              if (kind === "WIDE") onConfirm(Keypad.wide(n));
              else if (kind === "NO_BALL") onConfirm(Keypad.noBall(n));
              else if (kind === "BYE") onConfirm(Keypad.bye(n));
              else if (kind === "LEG_BYE") onConfirm(Keypad.legBye(n));
            }}
          />
        ))}
      </Grid>
    </Sheet>
  );
}

const st = StyleSheet.create({
  scoreRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: 14 },
  score: { color: C.white, fontSize: 52, fontWeight: "900", letterSpacing: -1 },
  scoreW: { color: C.mint, fontSize: 36 },
  overs: { color: C.white, fontSize: 22, fontWeight: "800" },
  oversMax: { color: "rgba(255,255,255,0.55)", fontSize: 15, fontWeight: "600" },
  crr: { color: "rgba(255,255,255,0.65)", fontSize: 13, marginTop: 2 },
  target: { color: C.gold, fontSize: 14, fontWeight: "700", marginTop: 6 },
  freeHit: { alignSelf: "flex-start", marginTop: 8, backgroundColor: C.gold, color: "#1a1405", fontWeight: "900", fontSize: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, overflow: "hidden" },
  banner: { backgroundColor: "#FEF3C7", color: "#92400E", fontWeight: "600", padding: 12, borderRadius: R.md, marginBottom: 10 },
  panel: { backgroundColor: C.white, borderRadius: R.lg, padding: 14 },
  lineRow: { flexDirection: "row", alignItems: "center", paddingVertical: 6, gap: 10 },
  lineName: { flex: 1, fontSize: 16, fontWeight: "700", color: C.ink2 },
  lineFig: { fontSize: 14, color: C.muted },
  divider: { height: 1, backgroundColor: C.border, marginVertical: 6 },
  over: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  overEmpty: { color: C.faint, fontSize: 13, paddingVertical: 6 },
  ballDot: { minWidth: 34, height: 34, borderRadius: 17, paddingHorizontal: 6, alignItems: "center", justifyContent: "center" },
  ballText: { fontSize: 12, fontWeight: "800" },
  partner: { marginTop: 10, fontSize: 12, color: C.muted },
  result: { marginTop: 14, backgroundColor: C.white, borderRadius: R.lg, padding: 16, borderWidth: 2, borderColor: C.green },
  resultTitle: { fontSize: 13, fontWeight: "800", color: C.greenDeep, textTransform: "uppercase" },
  resultText: { fontSize: 18, fontWeight: "800", color: C.ink, marginTop: 4 },
  pad: { backgroundColor: C.navy, paddingHorizontal: 10, paddingTop: 10, gap: 8 },
  padRow: { flexDirection: "row", gap: 8 },
  key: { flex: 1, height: 58, borderRadius: R.md, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 },
  keyText: { fontSize: 22, fontWeight: "900" },
  padTools: { flexDirection: "row", gap: 8 },
  tool: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: C.mint, borderRadius: R.sm, paddingVertical: 9 },
  toolText: { fontSize: 13, fontWeight: "800", color: C.navy },
  note: { marginTop: 14, backgroundColor: C.canvas, padding: 10, borderRadius: R.sm, color: C.ink2, fontSize: 13 },
});
