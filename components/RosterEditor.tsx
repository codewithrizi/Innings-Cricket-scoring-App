"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import ImagePick from "@/components/ImagePick";

export type Speciality = "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
export type BattingStyle = "RIGHT_HAND" | "LEFT_HAND";
export type BowlingStyle = "NONE" | "FAST" | "MEDIUM" | "LEG_SPIN" | "OFF_SPIN";

export interface PlayerDraft {
  key: string;
  id?: string;
  name: string;
  photo: string | null;
  speciality: Speciality;
  battingStyle: BattingStyle;
  bowlingStyle: BowlingStyle;
}

export const SPECIALITY_LABEL: Record<Speciality, string> = { BATTER: "Batter", BOWLER: "Bowler", ALL_ROUNDER: "All-rounder", WICKET_KEEPER: "Wicket-keeper" };
export const BOWLING_LABEL: Record<BowlingStyle, string> = { NONE: "Doesn't bowl", FAST: "Fast", MEDIUM: "Medium", LEG_SPIN: "Leg spin", OFF_SPIN: "Off spin" };
export const BATTING_LABEL: Record<BattingStyle, string> = { RIGHT_HAND: "Right-hand bat", LEFT_HAND: "Left-hand bat" };

const sel = "rounded-lg border border-black/15 bg-white px-2 py-2 text-[13px] text-ink";

export function newPlayer(name = ""): PlayerDraft {
  return { key: Math.random().toString(36).slice(2), name, photo: null, speciality: "ALL_ROUNDER", battingStyle: "RIGHT_HAND", bowlingStyle: "NONE" };
}

/** Player list with photo, role, batting hand and bowling style. "Add" keeps the keyboard flow fast. */
export default function RosterEditor({ players, onChange }: { players: PlayerDraft[]; onChange: (p: PlayerDraft[]) => void }) {
  const [quick, setQuick] = useState("");
  const update = (key: string, patch: Partial<PlayerDraft>) => onChange(players.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const add = () => {
    const name = quick.trim();
    if (!name) return;
    onChange([...players, newPlayer(name)]);
    setQuick("");
  };

  return (
    <div className="space-y-3">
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

      {players.length === 0 && <p className="rounded-xl bg-canvas p-4 text-center text-[13px] text-steel-500">No players yet. Type a name and tap Add.</p>}

      <ul className="space-y-2">
        {players.map((p, i) => (
          <li key={p.key} className="rounded-2xl border border-black/10 bg-white p-3">
            <div className="flex items-center gap-3">
              <ImagePick value={p.photo} onChange={(v) => update(p.key, { photo: v })} label={`Photo for ${p.name || `player ${i + 1}`}`} size={48} />
              <input className="field !py-2.5" value={p.name} placeholder={`Player ${i + 1}`} onChange={(e) => update(p.key, { name: e.target.value })} aria-label={`Player ${i + 1} name`} />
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
