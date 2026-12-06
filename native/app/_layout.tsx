import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AuthProvider, useAuth } from "../src/auth";
import { PosterEngineProvider } from "../src/PosterEngine";
import { startSync } from "../src/matches";
import { registerPush, wirePushTaps } from "../src/push";
import { C } from "../src/theme";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

function Root() {
  const { ready, session } = useAuth();
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);
  useEffect(() => startSync(), []);
  useEffect(() => wirePushTaps(), []);
  useEffect(() => {
    if (session) void registerPush(true);
  }, [session]);
  if (!ready) return null;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.canvas }, animation: "slide_from_right" }} />;
}

export default function Layout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <PosterEngineProvider>
            <StatusBar style="dark" />
            <Root />
          </PosterEngineProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
