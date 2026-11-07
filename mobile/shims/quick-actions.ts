import { callAction } from "../lib/server";
import type { QuickTeam } from "../../app/quick-actions";

export type { QuickTeam };
export const quickTeamByCode = (raw: string) => callAction<QuickTeam | { error: string }>("quickTeamByCode", raw);
export const myQuickTeams = () => callAction<{ code: string; name: string }[]>("myQuickTeams");
export const quickClub = async (): Promise<{ id?: string; error?: string }> => ({ error: "Not available in this version yet" });
