"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Trash2, UserPlus } from "lucide-react";
import { CLUB_PERMS, CLUB_ROLES, DEFAULT_PERMS, ROLE_LABEL, type ClubPerm, type ClubRoleId } from "@/lib/club-roles";
import { addClubMember, addFollowerAsMember, removeClubMember, setClubMemberAccess } from "@/app/team-actions";

export interface MemberRow {
  id: string;
  name: string;
  photo: string | null;
  code: string | null;
  role: ClubRoleId;
  permissions: ClubPerm[];
  isOwner: boolean;
}

export function AddMember({ clubId }: { clubId: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-2 border-b border-black/[0.06] px-4 pb-4 pt-1"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = (await addClubMember(clubId, code)) ?? {};
          setMsg(r);
          if (r.ok) {
            setCode("");
            router.refresh();
          }
        });
      }}
    >
      <div className="flex gap-2">
        <input className="field flex-1" placeholder="@username or Player ID" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Player username" autoCapitalize="none" />
        <button disabled={pending || !code.trim()} className="btn-primary shrink-0 !px-4">
          <UserPlus size={16} /> {pending ? "Adding…" : "Add"}
        </button>
      </div>
      {msg && <p className={`text-[13px] ${msg.error ? "text-leather" : "text-pitch"}`}>{msg.error ?? msg.ok}</p>}
    </form>
  );
}

export function MemberItem({ m, canEditAccess, canRemove }: { m: MemberRow; canEditAccess: boolean; canRemove: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<ClubRoleId>(m.role);
  const [perms, setPerms] = useState<ClubPerm[]>(m.permissions);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const editable = canEditAccess && !m.isOwner;
  return (
    <li className="px-4 py-3">
      <div className="flex items-center gap-3">
        {m.photo ? <img src={m.photo} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy text-[14px] font-bold text-white">{m.name.slice(0, 1).toUpperCase()}</span>}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-ink">{m.name}</p>
          <p className="truncate text-[12px] text-steel-500">
            {m.code ? `@${m.code} · ` : ""}
            {m.isOwner ? "All permissions" : m.permissions.length ? CLUB_PERMS.filter((p) => m.permissions.includes(p.id)).map((p) => p.label).join(", ") : "No permissions"}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${m.isOwner ? "bg-amberx text-ink" : m.permissions.length ? "bg-navy text-white" : "bg-canvas text-steel-700"}`}>{ROLE_LABEL[m.role] ?? m.role}</span>
        {editable && (
          <button type="button" onClick={() => setOpen(!open)} aria-label={`Edit ${m.name}`} aria-expanded={open} className="rounded-full p-1.5 text-steel-500 active:bg-black/5">
            <ChevronDown size={18} className={`transition ${open ? "rotate-180" : ""}`} />
          </button>
        )}
        {!editable && canRemove && !m.isOwner && m.permissions.length === 0 && (
          <button
            type="button"
            aria-label={`Remove ${m.name}`}
            onClick={() => start(async () => { const r = (await removeClubMember(m.id)) ?? {}; if (r.error) setMsg(r.error); else router.refresh(); })}
            className="rounded-full p-1.5 text-leather active:bg-black/5"
          >
            <Trash2 size={17} />
          </button>
        )}
      </div>
      {open && editable && (
        <div className="mt-3 space-y-3 rounded-xl bg-canvas p-3">
          <div>
            <p className="mb-1.5 text-[12px] font-bold text-steel-500">Role</p>
            <div className="flex flex-wrap gap-1.5">
              {CLUB_ROLES.filter((r) => r.id !== "OWNER").map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setRole(r.id);
                    setPerms(DEFAULT_PERMS[r.id]);
                  }}
                  className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${role === r.id ? "bg-navy text-white" : "border border-black/10 bg-white text-ink"}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[12px] font-bold text-steel-500">Permissions</p>
            <div className="space-y-1.5">
              {CLUB_PERMS.map((p) => (
                <label key={p.id} className="flex items-start gap-3 rounded-lg bg-white px-3 py-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[rgb(var(--c-pitch))]"
                    checked={perms.includes(p.id)}
                    onChange={(e) => setPerms(e.target.checked ? [...perms, p.id] : perms.filter((x) => x !== p.id))}
                  />
                  <span>
                    <span className="block text-[14px] font-semibold text-ink">{p.label}</span>
                    <span className="block text-[12px] text-steel-500">{p.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
          {msg && <p className="text-[13px] text-leather">{msg}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = (await setClubMemberAccess(m.id, role, perms)) ?? {};
                  if (r.error) setMsg(r.error);
                  else {
                    setMsg(null);
                    setOpen(false);
                    router.refresh();
                  }
                })
              }
              className="btn-primary flex-1"
            >
              {pending ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => start(async () => { const r = (await removeClubMember(m.id)) ?? {}; if (r.error) setMsg(r.error); else router.refresh(); })}
              className="btn-ghost !px-4 text-leather"
            >
              <Trash2 size={16} /> Remove
            </button>
          </div>
        </div>
      )}
      {!open && msg && <p className="mt-1 text-[12px] text-leather">{msg}</p>}
    </li>
  );
}

export interface FollowerRow {
  userId: string;
  name: string;
  photo: string | null;
  code: string | null;
}

/** A follower who is not a member yet: add them with a role in one tap. */
export function FollowerItem({ clubId, f, canAdd, canGiveRoles }: { clubId: string; f: FollowerRow; canAdd: boolean; canGiveRoles: boolean }) {
  const router = useRouter();
  const [role, setRole] = useState<ClubRoleId>("PLAYER");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <li className="px-4 py-3">
      <div className="flex items-center gap-3">
        {f.photo ? <img src={f.photo} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-canvas font-bold text-steel-500">{f.name.slice(0, 1).toUpperCase()}</span>}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-ink">{f.name}</p>
          {f.code && <p className="truncate text-[12px] text-steel-500">@{f.code}</p>}
        </div>
        {canAdd && (
          <>
            {canGiveRoles && (
              <select value={role} onChange={(e) => setRole(e.target.value as ClubRoleId)} className="rounded-lg border border-black/15 bg-white px-2 py-1.5 text-[13px]" aria-label={`Role for ${f.name}`}>
                {CLUB_ROLES.filter((r) => r.id !== "OWNER").map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await addFollowerAsMember(clubId, f.userId, role);
                  setMsg(r?.error ?? null);
                  if (r?.ok) router.refresh();
                })
              }
              className="btn-primary shrink-0 !px-3 !py-2 text-[13px]"
            >
              <UserPlus size={15} /> {pending ? "…" : "Add"}
            </button>
          </>
        )}
      </div>
      {msg && <p className="mt-1 text-[12px] text-leather">{msg}</p>}
    </li>
  );
}
