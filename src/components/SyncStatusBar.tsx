import { useSyncMetaStore } from "@/lib/sync/status";
import { Text, View } from "react-native";

export function SyncStatusBar() {
  const isOnline = useSyncMetaStore((s) => s.isOnline);
  const pendingCount = useSyncMetaStore((s) => s.pendingCount);

  if (isOnline && pendingCount === 0) return null;

  const noun = pendingCount === 1 ? "item" : "items";
  const label = !isOnline
    ? `Offline — ${pendingCount} ${noun} waiting to sync`
    : `Syncing ${pendingCount} ${noun}…`;

  return (
    <View
      className={`mt-3 rounded-full px-3 py-1.5 ${isOnline ? "bg-amber-50" : "bg-neutral-100"}`}
    >
      <Text
        className={`text-center font-league_medium text-xs ${
          isOnline ? "text-amber-700" : "text-neutral-500"
        }`}
      >
        {label}
      </Text>
    </View>
  );
}
