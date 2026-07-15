import { MediumText } from "@/components/texts/MediumText";
import { useSyncMetaStore } from "@/lib/sync/status";
import { View } from "react-native";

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
      className={`mt-3 rounded-full px-3 py-1.5 ${
        isOnline ? "bg-amber-50 dark:bg-amber-500/20" : "bg-neutral-100 dark:bg-neutral-800"
      }`}
    >
      <MediumText
        className={`text-center text-xs ${
          isOnline ? "text-amber-700 dark:text-amber-400" : "text-neutral-500 dark:text-neutral-400"
        }`}
      >
        {label}
      </MediumText>
    </View>
  );
}
