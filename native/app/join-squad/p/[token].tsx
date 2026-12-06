import { useCallback } from "react";
import { useLocalSearchParams } from "expo-router";
import JoinScreen, { action } from "../../../src/JoinScreen";

export default function ClaimSpot() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const run = useCallback(() => action("main.claimSquadSpot", token), [token]);
  return <JoinScreen title="Join squad" run={run} />;
}
