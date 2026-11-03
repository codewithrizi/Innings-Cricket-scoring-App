/**
 * Club roles and permissions. A role is a title; what a member can do is set by the
 * club owner with four permissions (a role only suggests the starting ticks).
 * The club owner (club.ownerId) always has every permission.
 */
export type ClubRoleId = "OWNER" | "ADMIN" | "MANAGER" | "SCORER" | "CAPTAIN" | "COACH" | "PLAYER";
export type ClubPerm = "EDIT_CLUB" | "MEMBERS" | "TOURNAMENTS" | "SCORE";

export const CLUB_ROLES: { id: ClubRoleId; label: string }[] = [
  { id: "OWNER", label: "Owner" },
  { id: "ADMIN", label: "Admin" },
  { id: "MANAGER", label: "Manager" },
  { id: "SCORER", label: "Scorer" },
  { id: "CAPTAIN", label: "Captain" },
  { id: "COACH", label: "Coach" },
  { id: "PLAYER", label: "Player" },
];
export const ROLE_LABEL: Record<string, string> = Object.fromEntries(CLUB_ROLES.map((r) => [r.id, r.label]));

export const CLUB_PERMS: { id: ClubPerm; label: string; hint: string }[] = [
  { id: "EDIT_CLUB", label: "Edit club", hint: "Name, logo, city and about" },
  { id: "MEMBERS", label: "Manage members", hint: "Add or remove members (only the owner gives roles and permissions)" },
  { id: "TOURNAMENTS", label: "Run tournaments", hint: "Create tournaments, teams and fixtures; edit and reset matches" },
  { id: "SCORE", label: "Score matches", hint: "Score any match in the club's tournaments" },
];
export const ALL_PERMS: ClubPerm[] = CLUB_PERMS.map((p) => p.id);

/** Starting ticks when the owner picks a role (the owner can change them after). */
export const DEFAULT_PERMS: Record<ClubRoleId, ClubPerm[]> = {
  OWNER: ALL_PERMS,
  ADMIN: ["EDIT_CLUB", "MEMBERS", "TOURNAMENTS", "SCORE"],
  MANAGER: ["TOURNAMENTS", "SCORE"],
  SCORER: ["SCORE"],
  CAPTAIN: [],
  COACH: [],
  PLAYER: [],
};

export function cleanPerms(list: unknown): ClubPerm[] {
  return Array.isArray(list) ? ALL_PERMS.filter((p) => list.includes(p)) : [];
}

/** Prisma select for a tournament's club: owner + members who were given any permission. */
export const CLUB_STAFF_SELECT = {
  ownerId: true,
  members: { where: { userId: { not: null }, NOT: { permissions: { isEmpty: true } } }, select: { userId: true, permissions: true } },
} as const;

export type ClubStaff = { ownerId: string; members?: { userId: string | null; permissions: string[] }[] } | null | undefined;

/** True when the user is the club owner or a member holding any of `perms`. */
export function clubHas(club: ClubStaff, userId: string | null | undefined, ...perms: ClubPerm[]): boolean {
  if (!club || !userId) return false;
  if (club.ownerId === userId) return true;
  return !!club.members?.some((m) => m.userId === userId && perms.some((p) => m.permissions.includes(p)));
}
