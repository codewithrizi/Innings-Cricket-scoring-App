import { useState } from "react";
import { Alert, Linking, RefreshControl, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { Crown, FileText, LogOut, Pencil, Settings, Shield, ShieldCheck, Trash2, Users2 } from "lucide-react-native";
import { useAuth } from "../../src/auth";
import { useApi } from "../../src/useApi";
import { SERVER } from "../../src/api";
import PlayerView, { type PlayerData } from "../../src/ui/PlayerView";
import { Button, Caps, Empty, Header, RoundButton } from "../../src/ui/kit";
import { Row } from "../../src/ui/bits";
import { C } from "../../src/theme";

export default function Profile() {
  const { session, signOut } = useAuth();
  const { data, reload } = useApi<PlayerData>(session ? "/api/native/player/me" : null);
  const [refreshing, setRefreshing] = useState(false);

  if (!session)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header large title="Profile" />
        <Empty title="Sign in to see your career" text="Every run, wicket and catch you play is saved to your profile." action={<Button title="Sign in" onPress={() => router.push("/login")} style={{ marginTop: 14, alignSelf: "stretch" }} />} />
        <View style={{ paddingHorizontal: 16 }}>
          <Row left={<FileText color={C.purple} size={20} />} title="Privacy policy" onPress={() => void Linking.openURL(`${SERVER}/privacy`)} />
        </View>
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        large
        title="Profile"
        right={
          <RoundButton onPress={() => router.push("/profile/edit")}>
            <Pencil color={C.purple} size={19} />
          </RoundButton>
        }
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => (setRefreshing(true), await reload(), setRefreshing(false))} />}>
        {data ? <PlayerView p={data} /> : null}

        <Caps style={{ marginTop: 26, marginBottom: 10, marginLeft: 4 }}>More</Caps>
        <Row left={<Crown color={C.gold} size={20} />} title="Innings Pro" sub="No ads, every poster, Go Live" onPress={() => router.push("/pro")} />
        <Row left={<Users2 color={C.purple} size={20} />} title="Clubs" sub="Your club, members and series" onPress={() => router.push("/clubs")} />
        {(data as unknown as { isAdmin?: boolean } | null)?.isAdmin && <Row left={<ShieldCheck color={C.purple} size={20} />} title="Admin" sub="Features and notifications" onPress={() => router.push("/admin")} />}
        <Row left={<Settings color={C.purple} size={20} />} title="Settings" sub="Notifications and app" onPress={() => router.push("/settings")} />
        <Row left={<Shield color={C.purple} size={20} />} title="Privacy policy" onPress={() => void Linking.openURL(`${SERVER}/privacy`)} />
        <Row left={<FileText color={C.purple} size={20} />} title="Terms" onPress={() => void Linking.openURL(`${SERVER}/terms`)} />
        <Row
          left={<LogOut color={C.ink2} size={20} />}
          title="Sign out"
          onPress={() => Alert.alert("Sign out?", undefined, [{ text: "Cancel", style: "cancel" }, { text: "Sign out", style: "destructive", onPress: () => void signOut() }])}
        />
        <Row left={<Trash2 color={C.red} size={20} />} title="Delete account" onPress={() => router.push("/profile/delete")} />
      </ScrollView>
    </View>
  );
}
