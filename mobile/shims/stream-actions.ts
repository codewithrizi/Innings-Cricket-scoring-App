import { callAction } from "../lib/server";
import type { OverlayInfo } from "../../app/stream-actions";

export type { OverlayInfo };
export const getOverlayInfo = (matchId: string) => callAction<OverlayInfo | { error: string }>("getOverlayInfo", matchId);
export const redeemStreamToken = (matchId: string, raw: string) => callAction<OverlayInfo | { error: string }>("redeemStreamToken", matchId, raw);
export const unlockWithAd = (matchId: string) => callAction<OverlayInfo | { error: string }>("unlockWithAd", matchId);
