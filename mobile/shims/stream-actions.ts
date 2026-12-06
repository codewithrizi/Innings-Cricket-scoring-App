import { callAction } from "../lib/server";
import type { OverlayInfo } from "../../app/stream-actions";

export type { OverlayInfo };
export type { UnlockOptions } from "../../app/stream-actions";
export const getOverlayInfo = (matchId: string, device?: string) => callAction<OverlayInfo | { error: string }>("getOverlayInfo", matchId, device);
export const redeemStreamToken = (matchId: string, raw: string) => callAction<OverlayInfo | { error: string }>("redeemStreamToken", matchId, raw);
export const unlockWithAd = (matchId: string, device?: string) => callAction<OverlayInfo | { error: string }>("unlockWithAd", matchId, device);
export const unlockWithPurchase = (matchId: string, source: "CREDIT" | "PASS" | "PRO_PLUS", device?: string) => callAction<OverlayInfo | { error: string }>("unlockWithPurchase", matchId, source, device);
