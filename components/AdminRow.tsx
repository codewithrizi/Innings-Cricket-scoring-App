"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import { adminDelete, adminEditUser, adminRename, adminSetStreamFree, type AdminKind } from "@/app/admin-actions";

export interface AdminItem {
  kind: AdminKind;
  id: string;
  title: string;
  sub: string;
  href: string | null;
  photo?: string | null;
  username?: string | null;
  locked?: boolean;
  /** players: live stream without access codes */
  streamFree?: boolean;
}

/** One searchable item with Open / Edit / Delete. Delete needs DELETE typed in — no browser dialogs. */
export default function AdminRow({ item }: { item: AdminItem }) {
  const [mode, setMode] = useState<"" | "edit" | "delete">("");
  const [name, setName] = useState(item.title);
  const [user, setUser] = useState(item.username ?? "");
  const [noPhoto, setNoPhoto] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [gone, setGone] = useState(false);
  const [free, setFree] = useState(!!item.streamFree);
  const [pending, start] = useTransition();
  if (gone) return <li className="px-4 py-3 text-[13px] font-semibold text-pitch-deep">{msg?.ok}</li>;

  return (
    <li className="px-4 py-3">
      <div className="flex items-center gap-3">
        {item.photo ? <img src={item.photo} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas text-[13px] font-bold text-steel-500">{item.title.slice(0, 1).toUpperCase()}</span>}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold text-ink">{item.title}</p>
          <p className="truncate text-[12px] text-steel-500">{item.sub}</p>
        </div>
        {item.href && (
          <Link href={item.href} aria-label="Open" className="rounded-full p-2 text-steel-500 active:bg-black/5">
            <ExternalLink size={17} />
          </Link>
        )}
        {!item.locked && (
          <>
            <button type="button" aria-label="Edit" onClick={() => { setMode(mode === "edit" ? "" : "edit"); setMsg(null); }} className="rounded-full p-2 text-link active:bg-black/5">
              <Pencil size={17} />
            </button>
            <button type="button" aria-label="Delete" onClick={() => { setMode(mode === "delete" ? "" : "delete"); setMsg(null); }} className="rounded-full p-2 text-leather active:bg-black/5">
              <Trash2 size={17} />
            </button>
          </>
        )}
      </div>

      {mode === "edit" && (
        <div className="mt-2 space-y-2 rounded-xl bg-canvas p-3">
          <input className="field !py-2" value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" />
          {item.kind === "user" && (
            <>
              <label className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={free}
                  onChange={(e) => {
                    const on = e.target.checked;
                    setFree(on);
                    start(async () => setMsg(await adminSetStreamFree(item.id, on)));
                  }}
                />{" "}
                Free live stream (no access code)
              </label>
              <input className="field !py-2" value={user} onChange={(e) => setUser(e.target.value)} aria-label="Username" placeholder="username" />
              <label className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <input type="checkbox" className="h-4 w-4" checked={noPhoto} onChange={(e) => setNoPhoto(e.target.checked)} /> Remove photo
              </label>
            </>
          )}
          <button
            type="button"
            disabled={pending}
            className="btn-primary w-full !py-2.5"
            onClick={() => start(async () => setMsg(item.kind === "user" ? await adminEditUser(item.id, name, user, noPhoto) : await adminRename(item.kind, item.id, name)))}
          >
            Save
          </button>
        </div>
      )}

      {mode === "delete" && (
        <div className="mt-2 space-y-2 rounded-xl bg-leather/10 p-3">
          <p className="text-[13px] font-semibold text-leather">This deletes “{item.title}” for everyone and can’t be undone. Type DELETE to confirm.</p>
          <input className="field !py-2" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Type DELETE" placeholder="DELETE" autoCapitalize="characters" />
          <button
            type="button"
            disabled={pending || confirm.trim().toUpperCase() !== "DELETE"}
            className="w-full rounded-xl bg-leather py-2.5 text-[14px] font-bold text-white disabled:opacity-40"
            onClick={() =>
              start(async () => {
                const r = await adminDelete(item.kind, item.id, confirm);
                setMsg(r);
                if (r.ok) setGone(true);
              })
            }
          >
            Delete for good
          </button>
        </div>
      )}
      {msg && !gone && <p className={`mt-2 text-[13px] font-semibold ${msg.error ? "text-leather" : "text-pitch-deep"}`}>{msg.error ?? msg.ok}</p>}
    </li>
  );
}
