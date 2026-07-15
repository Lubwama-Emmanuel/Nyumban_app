import { Button } from "@/components/Button";
import { useSessionStore } from "@/lib/auth/session";
import { View } from "react-native";

export default function AccountSettingsScreen() {
  const signOut = useSessionStore((s) => s.signOut);

  return (
    <View className="flex-1 bg-white px-4 pb-6 pt-4 dark:bg-neutral-900">
      <Button title="Sign out" onPress={() => signOut()} />
    </View>
  );
}
