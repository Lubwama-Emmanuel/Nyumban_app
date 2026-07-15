import { useSessionStore } from "@/lib/auth/session";
import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useSessionStore((s) => s.session);

  return (
    <View className="flex-1 bg-white" style={{ paddingTop: insets.top + 12 }}>
      <View className="px-4">
        <Text className="font-league_bold text-2xl text-neutral-900">Profile</Text>

        <View className="mt-6 rounded-2xl border border-neutral-200 p-4">
          <Text className="font-league_medium text-xs text-neutral-400">AGENT</Text>
          <Text className="mt-1 font-league_semi_bold text-lg text-neutral-900">
            {session?.displayName ?? "—"}
          </Text>

          <View className="mt-4 gap-3">
            <View>
              <Text className="font-league_medium text-xs text-neutral-400">AGENT ID</Text>
              <Text className="mt-0.5 font-league_regular text-sm text-neutral-700">
                {session?.agentId ?? "—"}
              </Text>
            </View>
            <View>
              <Text className="font-league_medium text-xs text-neutral-400">
                ASSIGNED REGION
              </Text>
              <Text className="mt-0.5 font-league_regular text-sm capitalize text-neutral-700">
                {session?.assignedRegion ?? "—"}
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => router.push("/account-settings")}
          className="mt-4 flex-row items-center justify-between rounded-2xl border border-neutral-200 p-4 active:bg-neutral-50"
        >
          <Text className="font-league_medium text-base text-neutral-900">Account Settings</Text>
          <Text className="font-league_regular text-neutral-400">›</Text>
        </Pressable>
      </View>
    </View>
  );
}
