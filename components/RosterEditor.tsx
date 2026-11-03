"use client";

import { BATTING_LABEL, BOWLING_LABEL, SPECIALITY_LABEL } from "@/lib/player-labels";
export { BATTING_LABEL, BOWLING_LABEL, SPECIALITY_LABEL };

import { useRef, useState, useTransition } from "react";
import { BadgeCheck, MessageCircle, Plus, Trash2 } from "lucide-react";
import ImagePick from "@/components/ImagePick";
import { lookupPlayer } from "@/app/player-actions";
import { displayPlayerId } from "@/lib/username";

export type Speciality = "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
export type BattingStyle = "RIGHT_HAND" | "LEFT_HAND";
export type BowlingStyle = "NONE" | "FAST" | "MEDIUM" | "LEG_SPIN" | "OFF_SPIN";

export interface PlayerDraft {
  key: string;
  id?: string;
  /** Linked Innings account (added by Player ID or joined via invite) */
  userId?: string | null;
  code?: string | null;
  name: string;
  photo: string | null;
  /** No-background copy of a new photo (for posters) */
  photoCut?: string | null;
  speciality: Speciality;
  battingStyle: BattingStyle;
  bowlingStyle: BowlingStyle;
}


const sel = "rounded-lg border border-black/15 bg-white px-2 py-2 text-[13px] text-ink";

export function newPlayer(name = ""): PlayerDraft {
  return { key: Math.random().toString(36).slice(2), name, photo: null, speciality: "ALL_ROUNDER", battingStyle: "RIGHT_HAND", bowlingStyle: "NONE" };
}

/** Player list with photo, role, batting hand and bowling style. "Add" keeps the keyboard flow fast. */
export default function RosterEditor({
  players,
  onChange,
  allowPlayerId = false,
  invites,
  teamName,
}: {
  players: PlayerDraft[];
  onChange: (p: PlayerDraft[]) => void;
  /** Show "Add by Player ID" (needs a signed-in captain) */
  allowPlayerId?: boolean;
  /** Saved player id → invite token, for players not yet linked to an account */
  invites?: Record<string, string>;
  teamName?: string;
}) {
  const [quick, setQuick] = useState("");
  const latest = useRef(players);
  latest.current = players;
  const [mode, setMode] = useState<"name" | "id">("name");
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [looking, startLookup] = useTransition();
  const addById = () =>
    startLookup(async () => {
      setLookupError(null);
      const res = await lookupPlayer(quick);
      if (res.error || !res.player) return setLookupError(res.error ?? "Not found");
      const pl = res.player;
      if (players.some((p) => p.userId === pl.userId)) return setLookupError(`${pl.name} is already in the team.`);
      onChange([...players, { key: Math.random().toString(36).slice(2), userId: pl.userId, code: pl.code, name: pl.name, photo: pl.photo, speciality: pl.speciality, battingStyle: pl.battingStyle, bowlingStyle: pl.bowlingStyle }]);
      setQuick("");
    });
  const update = (key: string, patch: Partial<PlayerDraft>) => onChange(players.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const add = () => {
    const name = quick.trim();
    if (!name) return;
    onChange([...players, newPlayer(name)]);
    setQuick("");
  };

  return (
    <div className="space-y-3">
      {allowPlayerId && (
        <div className="grid grid-cols-2 rounded-xl bg-canvas p-1 text-[13px] font-semibold">
          {(["name", "id"] as const).map((m) => (
            <button key={m} type="button" onClick={() => { setMode(m); setLookupError(null); }} className={`rounded-lg py-2 ${mode === m ? "bg-white text-ink shadow-metal" : "text-steel-500"}`}>
              {m === "name" ? "Add by name" : "Add by username"}
            </button>
          ))}
        </div>
      )}
      {mode === "id" ? (
        <>
          <div className="flex gap-2">
            <input className="field !py-3" placeholder="@username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={quick} onChange={(e) => setQuick(e.target.value.trim())} aria-label="Player username" />
            <button type="button" disabled={looking} onClick={addById} className="flex shrink-0 items-center gap-1 rounded-xl bg-navy px-4 text-[14px] font-bold text-white active:scale-95">
              <Plus size={16} /> {looking ? "…" : "Add"}
            </button>
          </div>
          {lookupError && <p className="text-[13px] text-leather">{lookupError}</p>}
          <p className="text-[12px] text-steel-500">Ask the player for their Innings username (Account page). Older Player IDs (P-…) also work.</p>
        </>
      ) : (
      <div className="flex gap-2">
        <input
          className="field !py-3"
          placeholder="Player name"
          value={quick}
          onChange={(e) => setQuick(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          aria-label="New player name"
        />
        <button type="button" onClick={add} className="flex shrink-0 items-center gap-1 rounded-xl bg-navy px-4 text-[14px] font-bold text-white active:scale-95">
          <Plus size={16} /> Add
        </button>
      </div>
      )}

      {players.length === 0 && <p className="rounded-xl bg-canvas p-4 text-center text-[13px] text-steel-500">No players yet. Type a name and tap Add.</p>}

      <ul className="space-y-2">
        {players.map((p, i) => (
          <li key={p.key} className="rounded-2xl border border-black/10 bg-white p-3">
            <div className="flex items-center gap-3">
              {p.userId ? (
                // Linked players own their photo: only they can change it from their profile
                p.photo ? (
                  <img src={p.photo} alt="" title="Only the player can change this photo" className="h-12 w-12 shrink-0 rounded-full object-cover" />
                ) : (
                  <span title="Only the player can add a photo" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-canvas text-[16px] font-bold text-steel-500">
                    {(p.name || "?").slice(0, 1).toUpperCase()}
                  </span>
                )
              ) : (
                <ImagePick
                  value={p.photo}
                  onChange={(v) => update(p.key, { photo: v, photoCut: null })}
                  onCut={(cut) => void cut.then((c) => c && onChange(latest.current.map((x) => (x.key === p.key ? { ...x, photoCut: c } : x))))}
                  label={`Photo for ${p.name || `player ${i + 1}`}`} size={48} />
              )}
              <div className="min-w-0 flex-1">
                <input className="field !py-2.5" value={p.name} placeholder={`Player ${i + 1}`} onChange={(e) => update(p.key, { name: e.target.value })} aria-label={`Player ${i + 1} name`} />
                {p.userId ? (
                  <span className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-pitch-deep">
                    <BadgeCheck size={13} /> Linked{p.code ? ` · ${displayPlayerId(p.code)}` : ""} · stats saved
                  </span>
                ) : p.id && invites?.[p.id] ? (
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`Join ${teamName ?? "my team"} on Innings so your stats are saved: ${typeof window !== "undefined" ? window.location.origin : ""}/join-player/${invites[p.id]}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#128C7E]"
                  >
                    <MessageCircle size={13} /> Send invite link
                  </a>
                ) : null}
              </div>
              <button type="button" onClick={() => onChange(players.filter((x) => x.key !== p.key))} aria-label={`Remove ${p.name}`} className="rounded-full p-2 text-steel-500 active:text-leather">
                <Trash2 size={17} />
              </button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <select className={sel} value={p.speciality} onChange={(e) => update(p.key, { speciality: e.target.value as Speciality })} aria-label="Role">
                {Object.entries(SPECIALITY_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <select className={sel} value={p.battingStyle} onChange={(e) => update(p.key, { battingStyle: e.target.value as BattingStyle })} aria-label="Batting">
                {Object.entries(BATTING_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <select className={sel} value={p.bowlingStyle} onChange={(e) => update(p.key, { bowlingStyle: e.target.value as BowlingStyle })} aria-label="Bowling style">
                {Object.entries(BOWLING_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
