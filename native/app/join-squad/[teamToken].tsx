import { useCallback } from "react";
import { useLocalSearchParams } from "expo-router";
import JoinScreen, { action } from "../../src/JoinScreen";

export default function JoinSquad() {
  const { teamToken } = useLocalSearchParams<{ teamToken: string }>();
  const run = useCallback(() => action("main.joinSquad", teamToken), [teamToken]);
  return <JoinScreen title="Join squad" run={run} />;
}
