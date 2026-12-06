import { useCallback } from "react";
import { useLocalSearchParams } from "expo-router";
import JoinScreen, { action } from "../../src/JoinScreen";

export default function ClaimTeam() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const run = useCallback(() => action("main.claimTeam", token), [token]);
  return <JoinScreen title="Captain invite" run={run} />;
}
