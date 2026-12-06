import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeftRight, CloudOff, ListOrdered, Radio, Undo2 } from "lucide-react-native";
import { AdBanner, showInningsBreakAd } from "../../src/ads";
import { isUploading, loadMatch, onSyncChange, saveMatch, type StoredMatch } from "../../src/matches";
import {
  Keypad,
  availableBatters,
  bowlerOptions,
  currentInnings,
  formatOvers,
  rainTarget,
  maxWickets,
  replay,
  scoreboard,
  tryApply,
  undoLastBall,
  type DismissalType,
  type MatchState,
  type ScoringEvent,
  type TeamSetup,
} from "../../src/shared/scoring-engine";
import { BallCircle, Button, Caps, Card, Chip, ErrorText, Field, Grid, Header, Label, Pill, RoundButton, Sheet, Stepper, tap } from "../../src/ui/kit";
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
  const [sheet, setSheet] = useState<null | "wicket" | ExtraKind | "bowler" | "more" | "rain">(null);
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
      if (r.state.phase === "INNINGS_BREAK") void showInningsBreakAd();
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

  const prev = state.currentInningsIndex > 0 ? state.innings[state.currentInningsIndex - 1] : null;
  const prevTeam = prev ? teamOf(state, prev.battingTeamId) : null;
  const thisOverRuns = sb.thisOver.reduce((n, b) => n + b.totalRuns, 0);
  const legalInOver = sb.thisOver.filter((b) => b.isLegal).length;
  const slots = Math.max(0, bpo - legalInOver);
  const bowlerOvers = sb.bowler ? `${Math.floor(sb.bowler.legalBalls / bpo)}.${sb.bowler.legalBalls % bpo}` : "0.0";
  const bowlerEcon = sb.bowler && sb.bowler.legalBalls ? ((sb.bowler.runs * bpo) / sb.bowler.legalBalls).toFixed(1) : "0.0";

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        back
        title={`${state.setup.teamA.name.toUpperCase()} vs ${state.setup.teamB.name.toUpperCase()}`}
        right={
          <View style={{ flexDirection: "row", gap: 8 }}>
            <RoundButton onPress={() => router.push(`/golive/${id}`)}>
              <Radio color={C.red} size={19} />
            </RoundButton>
            <RoundButton onPress={() => router.push(`/scorecard/${id}`)}>
              <ListOrdered color={C.purple} size={20} />
            </RoundButton>
          </View>
        }
      />

      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 16 }}>
        {readOnly && <Text style={st.banner}>Scoring moved to another phone. This phone can only view.</Text>}

        {/* Innings line */}
        <View style={st.infoRow}>
          <View style={st.innBadge}>
            <Text style={st.innBadgeText}>{inn.isSuperOver ? "SUPER OVER" : `INN ${state.currentInningsIndex + 1}`}</Text>
          </View>
          <Text style={st.infoText}>
            {sb.maxOvers} OV{state.setup.rules.modeName ? ` · ${state.setup.rules.modeName.toUpperCase()}` : ""}
          </Text>
          <View style={{ flex: 1 }} />
          <SyncBadge match={match} />
        </View>
        <View style={st.infoRow2}>
          <Text style={st.prevText}>{prev && prevTeam ? `${prevTeam.name.toUpperCase()}  ${prev.runs}/${prev.wickets}  (${formatOvers(prev.legalBalls, bpo)} ov)` : `TOSS: ${teamOf(state, state.setup.toss.winnerTeamId).name.toUpperCase()} CHOSE TO ${state.setup.toss.decision}`}</Text>
          {sb.target !== null && <Text style={st.targetText}>TARGET  {sb.target}</Text>}
        </View>

        {/* Big score */}
        <View style={st.scoreRow}>
          <Text style={st.score}>
            {sb.runs}
            <Text style={st.scoreW}>/{sb.wickets}</Text>
          </Text>
          <Text style={st.scoreOv}>({sb.overs})</Text>
          <View style={{ flex: 1 }} />
          <View style={{ alignItems: "flex-end" }}>
            <Text style={st.batTeam} numberOfLines={1}>
              {sb.battingTeam.name.toUpperCase()}
            </Text>
            <Caps style={{ marginTop: 2 }}>Batting</Caps>
          </View>
        </View>

        <View style={st.pills}>
          <Pill label="CRR" value={sb.crr.toFixed(2)} />
          {sb.required && <Pill label="RRR" value={sb.required.rrr.toFixed(2)} tone="purple" />}
          {sb.required && <Pill label="NEED" value={`${sb.required.runs} in ${sb.required.balls}`} tone="purple" />}
          {!sb.required && state.currentInningsIndex === 0 && inn.legalBalls > 0 && <Pill label="PROJ" value={sb.projected} tone="purple" />}
          {sb.freeHit && <Pill label="FREE HIT" tone="gold" />}
          {sb.powerplay && <Pill label="POWERPLAY" tone="blue" />}
        </View>

        {/* Batting */}
        <Caps style={st.block}>Batting</Caps>
        <View style={st.rule} />
        <BatterRow b={sb.striker} on />
        {!single && (
          <>
            <View style={st.rule} />
            <BatterRow b={sb.nonStriker} />
          </>
        )}

        {/* Bowling */}
        <Caps style={st.block}>Bowling</Caps>
        <View style={st.rule} />
        <View style={st.personRow}>
          <View style={{ flex: 1 }}>
            <Text style={st.personName} numberOfLines={1}>
              {sb.bowler ? sb.bowler.name.toUpperCase() : "—"}
            </Text>
            <Text style={st.personSub}>
              {bowlerOvers} OV · ECON {bowlerEcon} · <Text style={st.overRuns}> {thisOverRuns} </Text> runs this over
            </Text>
          </View>
          <Text style={st.bigFig}>{sb.bowler ? `${sb.bowler.wickets}/${sb.bowler.runs}` : "0/0"}</Text>
        </View>

        {/* This over */}
        <View style={st.over}>
          {sb.thisOver.map((b) => (
            <BallCircle key={b.sequence} b={b} size={36} />
          ))}
          {Array.from({ length: slots }).map((_, i) => (
            <BallCircle key={`s${i}`} b={null} size={36} />
          ))}
        </View>
        <Text style={st.partner}>
          Partnership {sb.partnership.runs} ({sb.partnership.balls}) · Extras {sb.extrasTotal}
        </Text>

        {state.phase === "COMPLETED" && (
          <Card style={{ marginTop: 18 }}>
            <Caps style={{ color: C.purple }}>Match finished</Caps>
            <Text style={st.resultText}>{state.result?.summary}</Text>
            <Button title="Full scorecard" kind="dark" onPress={() => router.replace(`/scorecard/${id}`)} style={{ marginTop: 12 }} />
          </Card>
        )}

        <ErrorText>{error}</ErrorText>
      </ScrollView>

      <AdBanner />

      {/* Keypad */}
      <View style={[st.pad, { paddingBottom: insets.bottom + 10 }]}>
        <View style={st.padRow}>
          {[0, 1, 2, 3].map((n) => (
            <Key key={n} label={`${n}`} disabled={!inPlay} onPress={() => void commit(Keypad.runs(n as 0 | 1 | 2 | 3))} />
          ))}
          <Key label="4" tone="four" disabled={!inPlay} onPress={() => void commit(Keypad.runs(4))} />
          {single && state.setup.rules.sixIsOut ? (
            <Key label="6" sub="OUT" tone="out" disabled={!inPlay} onPress={() => inn.strikerId && void commit(Keypad.sixOut(inn.strikerId, availableBatters(state)[0]?.id ?? null))} />
          ) : (
            <Key label="6" tone="six" disabled={!inPlay} onPress={() => void commit(Keypad.runs(6))} />
          )}
          <Key label="+" disabled={!inPlay} onPress={() => setSheet("more")} />
        </View>
        <View style={st.padRow}>
          <Key label="WD" tone="extra" disabled={!inPlay} onPress={() => setSheet("WIDE")} />
          <Key label="NB" tone="extra" disabled={!inPlay} onPress={() => setSheet("NO_BALL")} />
          <Key label="BYE" tone="extra" disabled={!inPlay || !state.setup.rules.extras.byesAllowed} onPress={() => setSheet("BYE")} />
          <Key label="LB" tone="extra" disabled={!inPlay || !state.setup.rules.extras.legByesAllowed} onPress={() => setSheet("LEG_BYE")} />
          <Key icon={<Undo2 color={C.ink} size={20} />} label="" disabled={readOnly || match.events.length === 0} onPress={undo} />
          <Key label="WICKET" tone="wicket" wide disabled={!inPlay} onPress={() => setSheet("wicket")} />
        </View>
      </View>

      {!readOnly && (
        <>
          <OpenersSheet state={state} open={state.phase === "AWAITING_OPENERS" || state.phase === "INNINGS_BREAK"} onStart={(ev) => void commit(ev)} />
          <BowlerSheet state={state} open={state.phase === "AWAITING_BOWLER" || sheet === "bowler"} onPick={(bowlerId) => void commit({ kind: "SET_BOWLER", bowlerId })} onClose={sheet === "bowler" ? () => setSheet(null) : undefined} />
          <BatterSheet state={state} open={state.phase === "AWAITING_BATTER"} onPick={(incomingId) => void commit({ kind: "REPLACE_BATTER", outgoingId: "", incomingId })} />
          <WicketSheet state={state} open={sheet === "wicket"} onClose={() => setSheet(null)} onConfirm={(ev) => void commit(ev)} />
          <ExtraSheet kind={sheet === "WIDE" || sheet === "NO_BALL" || sheet === "BYE" || sheet === "LEG_BYE" ? sheet : null} single={single} onClose={() => setSheet(null)} onConfirm={(ev) => void commit(ev)} />
          <Sheet open={sheet === "more"} title="More" onClose={() => setSheet(null)}>
            <Label>Runs including overthrows</Label>
            <Grid>
              <Chip label="5 runs" onPress={() => void commit(Keypad.runs(5))} />
              <Chip label="7 runs" onPress={() => void commit(Keypad.runs(7))} />
            </Grid>
            {!single && <Button title="Swap strike" kind="light" icon={<ArrowLeftRight color={C.ink} size={18} />} onPress={() => void commit({ kind: "SWAP_STRIKE" })} style={{ marginTop: 14 }} />}
            <Button title="Change bowler" kind="light" onPress={() => setSheet("bowler")} style={{ marginTop: 10 }} />
            <Button title="Retire a batter / replace" kind="light" onPress={() => setSheet("wicket")} style={{ marginTop: 10 }} />
            <Button title="Rain / lost time: cut overs" kind="light" onPress={() => setSheet("rain")} style={{ marginTop: 10 }} />
          </Sheet>
          <RainSheet state={state} open={sheet === "rain"} onClose={() => setSheet(null)} onConfirm={(ev) => void commit(ev)} />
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
  if (match.synced)
    return (
      <View style={st.live}>
        <View style={[st.liveDot, { backgroundColor: C.mintDot }]} />
        <Text style={st.liveText}>LIVE</Text>
      </View>
    );
  return (
    <View style={st.live}>
      {isUploading(match.setup.matchId) ? <ActivityIndicator color={C.purple} size="small" /> : <CloudOff color={C.muted} size={14} />}
      <Text style={[st.liveText, { color: C.muted }]}>{isUploading(match.setup.matchId) ? "UPLOADING" : "SAVED ON PHONE"}</Text>
    </View>
  );
}

function BatterRow({ b, on }: { b: { name: string; runs: number; balls: number; fours: number; sixes: number } | null; on?: boolean }) {
  const sr = b && b.balls ? ((b.runs * 100) / b.balls).toFixed(1) : "0.0";
  return (
    <View style={st.personRow}>
      <View style={[st.strikeDot, { opacity: on ? 1 : 0 }]} />
      <View style={{ flex: 1 }}>
        <Text style={[st.personName, !on && { color: C.ink2, fontWeight: "600" }]} numberOfLines={1}>
          {b ? b.name.toUpperCase() : "—"}
        </Text>
        <Text style={st.personSub}>
          4 x {b?.fours ?? 0} · 6 x {b?.sixes ?? 0} · SR: {sr}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text style={[st.bigFig, !on && { color: C.ink2 }]}>{b?.runs ?? 0}</Text>
        <Text style={st.personSub}>({b?.balls ?? 0})</Text>
      </View>
    </View>
  );
}

function Key({ label, sub, onPress, disabled, tone, icon, wide }: { label: string; sub?: string; onPress: () => void; disabled?: boolean; tone?: "four" | "six" | "extra" | "out" | "wicket"; icon?: ReactNode; wide?: boolean }) {
  const bg = tone === "four" ? C.purpleMid : tone === "six" ? C.purple : tone === "out" ? C.red : tone === "wicket" ? C.black : tone === "extra" ? C.white : "#EDEDF2";
  const fg = tone === "four" || tone === "six" || tone === "out" || tone === "wicket" ? C.white : C.ink;
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [st.key, wide && { flex: 2.2 }, tone === "extra" && st.keyExtra, { backgroundColor: bg, opacity: disabled ? 0.35 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] }]}
    >
      {icon}
      {label ? <Text style={[st.keyText, { color: fg }, label.length > 2 && { fontSize: 14, fontWeight: "800", letterSpacing: 0.8 }]}>{label}</Text> : null}
      {sub ? <Text style={{ color: fg, fontSize: 9, fontWeight: "800" }}>{sub}</Text> : null}
    </Pressable>
  );
}

function RainSheet({ state, open, onClose, onConfirm }: { state: MatchState; open: boolean; onClose: () => void; onConfirm: (ev: ScoringEvent) => void }) {
  const [overs, setOvers] = useState(Math.max(1, state.setup.rules.oversPerInnings - 2));
  const [target, setTarget] = useState("");
  const chase = state.currentInningsIndex === 1;
  const est = chase ? rainTarget(state, overs) : null;
  return (
    <Sheet open={open} title="Cut overs" subtitle={chase ? "The chase gets fewer overs and a revised target." : "Both sides get the new number of overs."} onClose={onClose}>
      <Stepper label="New overs per innings" value={overs} onChange={setOvers} min={1} max={state.setup.rules.oversPerInnings} />
      {chase && (
        <>
          <Text style={st.note}>Revised target by average run rate: {est ?? "—"}. Enter the umpire's DLS target to use that instead.</Text>
          <View style={{ height: 10 }} />
          <Field placeholder="DLS target (optional)" keyboardType="number-pad" value={target} onChangeText={setTarget} />
        </>
      )}
      <Button title="Cut overs" onPress={() => onConfirm({ kind: "REDUCE_OVERS", overs, target: target ? Number(target) : null })} />
    </Sheet>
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
  banner: { backgroundColor: C.goldSoft, color: "#8A6200", fontWeight: "600", padding: 12, borderRadius: R.md, marginBottom: 10 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 },
  innBadge: { backgroundColor: C.black, borderRadius: 6, paddingHorizontal: 9, paddingVertical: 5 },
  innBadgeText: { color: C.white, fontWeight: "800", fontSize: 12, letterSpacing: 0.6 },
  infoText: { color: C.muted, fontSize: 13, fontWeight: "600", letterSpacing: 1 },
  infoRow2: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  prevText: { flex: 1, color: C.muted, fontSize: 13, fontWeight: "600", letterSpacing: 0.8 },
  targetText: { color: C.muted, fontSize: 13, fontWeight: "700", letterSpacing: 1.6 },
  scoreRow: { flexDirection: "row", alignItems: "flex-end", marginTop: 6, gap: 8 },
  score: { color: C.ink, fontSize: 76, fontWeight: "900", letterSpacing: -3, lineHeight: 84 },
  scoreW: { color: C.faint, fontWeight: "800" },
  scoreOv: { color: C.muted, fontSize: 20, fontWeight: "500", marginBottom: 14 },
  batTeam: { color: C.ink, fontSize: 18, fontWeight: "800", maxWidth: 150 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  block: { marginTop: 26, marginBottom: 8 },
  rule: { height: 1, backgroundColor: C.border },
  personRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 14 },
  strikeDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: C.purple },
  personName: { fontSize: 18, fontWeight: "700", color: C.ink, letterSpacing: 0.4 },
  personSub: { fontSize: 13, color: C.muted, marginTop: 3, letterSpacing: 0.3 },
  overRuns: { backgroundColor: C.purpleSoft, color: C.purple, fontWeight: "800" },
  bigFig: { fontSize: 34, fontWeight: "900", color: C.ink, letterSpacing: -1 },
  over: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  partner: { marginTop: 12, fontSize: 12, color: C.muted },
  resultText: { fontSize: 19, fontWeight: "800", color: C.ink, marginTop: 6 },
  live: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.white, borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 5 },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  liveText: { fontSize: 11, fontWeight: "800", color: C.ink, letterSpacing: 1 },
  pad: { backgroundColor: C.bg, paddingHorizontal: 12, paddingTop: 10, gap: 8, borderTopWidth: 1, borderTopColor: C.border },
  padRow: { flexDirection: "row", gap: 7 },
  key: { flex: 1, height: 60, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  keyExtra: { borderWidth: 1.5, borderColor: C.border },
  keyText: { fontSize: 26, fontWeight: "600" },
  note: { marginTop: 14, backgroundColor: C.white, padding: 10, borderRadius: R.sm, color: C.ink2, fontSize: 13 },
});
