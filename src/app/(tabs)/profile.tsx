import { BoldText } from "@/components/texts/BoldText";
import { MediumText } from "@/components/texts/MediumText";
import { RegularText } from "@/components/texts/RegularText";
import { SemiBoldText } from "@/components/texts/SemiBoldText";
import { useSessionStore } from "@/lib/auth/session";
import { useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import { Pressable, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useSessionStore((s) => s.session);
  const { colorScheme, setColorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";

  return (
    <View className="flex-1 bg-white dark:bg-neutral-900" style={{ paddingTop: insets.top + 12 }}>
      <View className="px-4">
        <BoldText className="text-2xl">Profile</BoldText>

        <View className="mt-6 rounded-2xl border border-neutral-200 p-4 dark:border-neutral-700">
          <MediumText className="text-xs text-neutral-400 dark:text-neutral-500">
            AGENT
          </MediumText>
          <SemiBoldText className="mt-1 text-lg">{session?.displayName ?? "—"}</SemiBoldText>

          <View className="mt-4 gap-3">
            <View>
              <MediumText className="text-xs text-neutral-400 dark:text-neutral-500">
                AGENT ID
              </MediumText>
              <RegularText className="mt-0.5 text-sm text-neutral-700 dark:text-neutral-300">
                {session?.agentId ?? "—"}
              </RegularText>
            </View>
            <View>
              <MediumText className="text-xs text-neutral-400 dark:text-neutral-500">
                ASSIGNED REGION
              </MediumText>
              <RegularText className="mt-0.5 text-sm capitalize text-neutral-700 dark:text-neutral-300">
                {session?.assignedRegion ?? "—"}
              </RegularText>
            </View>
          </View>
        </View>

        <View className="mt-4 flex-row items-center justify-between rounded-2xl border border-neutral-200 p-4 dark:border-neutral-700">
          <MediumText className="text-base">Dark Mode</MediumText>
          <Switch
            value={isDark}
            onValueChange={(value) => setColorScheme(value ? "dark" : "light")}
            trackColor={{ false: "#d4d4d4", true: "#f59e0b" }}
            thumbColor="#ffffff"
          />
        </View>

        <Pressable
          onPress={() => router.push("/account-settings")}
          className="mt-4 flex-row items-center justify-between rounded-2xl border border-neutral-200 p-4 active:bg-neutral-50 dark:border-neutral-700 dark:active:bg-neutral-800"
        >
          <MediumText className="text-base">Account Settings</MediumText>
          <RegularText className="text-neutral-400 dark:text-neutral-500">›</RegularText>
        </Pressable>
      </View>
    </View>
  );
}
