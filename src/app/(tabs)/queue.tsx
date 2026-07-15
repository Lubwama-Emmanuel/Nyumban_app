import { SyncStatusBar } from "@/components/SyncStatusBar";
import { BoldText } from "@/components/texts/BoldText";
import { MediumText } from "@/components/texts/MediumText";
import { RegularText } from "@/components/texts/RegularText";
import { SemiBoldText } from "@/components/texts/SemiBoldText";
import {
  getInspectionsByStatus,
  type Inspection,
  type InspectionStatus,
} from "@/lib/db/inspections";
import { getCachedPropertyDetail } from "@/lib/db/properties";
import { resolveConflict, runSync } from "@/lib/sync/engine";
import { useFocusEffect, useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ALL_STATUSES: InspectionStatus[] = [
  "draft",
  "pending_sync",
  "syncing",
  "conflict",
  "failed",
  "synced",
];

type StatusMeta = { label: string; color: string; bg: string };

const STATUS_META_LIGHT: Record<InspectionStatus, StatusMeta> = {
  draft: { label: "In progress", color: "#6b7280", bg: "#f3f4f6" },
  pending_sync: { label: "Pending", color: "#b45309", bg: "#fef3c7" },
  syncing: { label: "Syncing", color: "#b45309", bg: "#fef3c7" },
  synced: { label: "Synced", color: "#15803d", bg: "#dcfce7" },
  conflict: { label: "Conflict", color: "#b91c1c", bg: "#fee2e2" },
  failed: { label: "Failed", color: "#b91c1c", bg: "#fee2e2" },
};

const STATUS_META_DARK: Record<InspectionStatus, StatusMeta> = {
  draft: { label: "In progress", color: "#a1a1aa", bg: "#27272a" },
  pending_sync: { label: "Pending", color: "#fbbf24", bg: "#78350f" },
  syncing: { label: "Syncing", color: "#fbbf24", bg: "#78350f" },
  synced: { label: "Synced", color: "#4ade80", bg: "#14532d" },
  conflict: { label: "Conflict", color: "#f87171", bg: "#7f1d1d" },
  failed: { label: "Failed", color: "#f87171", bg: "#7f1d1d" },
};

export default function QueueScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const statusMeta = colorScheme === "dark" ? STATUS_META_DARK : STATUS_META_LIGHT;
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [propertyNames, setPropertyNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const lists = await Promise.all(ALL_STATUSES.map((s) => getInspectionsByStatus(s)));
    const merged = lists.flat().sort((a, b) => b.updatedAt - a.updatedAt);
    setInspections(merged);

    const uniqueIds = [...new Set(merged.map((i) => i.propertyId))];
    const details = await Promise.all(uniqueIds.map((id) => getCachedPropertyDetail(id)));
    const names: Record<string, string> = {};
    uniqueIds.forEach((id, i) => {
      names[id] = details[i]?.name ?? "Unknown property";
    });
    setPropertyNames(names);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRetry = async (id: string) => {
    setRetryingId(id);
    try {
      await resolveConflict(id);
      await runSync();
      await load();
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <View className="flex-1 bg-white dark:bg-neutral-900" style={{ paddingTop: insets.top + 12 }}>
      <View className="px-4">
        <BoldText className="text-2xl">Inspections</BoldText>
        <SyncStatusBar />
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 16 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      >
        {inspections.length === 0 ? (
          <RegularText className="mt-12 text-center text-neutral-400 dark:text-neutral-500">
            No inspections yet.
          </RegularText>
        ) : (
          inspections.map((inspection) => {
            const meta = statusMeta[inspection.status];
            const canRetry = inspection.status === "conflict" || inspection.status === "failed";
            const isDraft = inspection.status === "draft";

            return (
              <Pressable
                key={inspection.id}
                onPress={() => {
                  if (isDraft) router.push(`/inspection/${inspection.id}`);
                }}
                className="mb-3 rounded-2xl border border-neutral-200 p-4 dark:border-neutral-700"
              >
                <View className="flex-row items-center justify-between">
                  <SemiBoldText className="flex-1 text-sm">
                    {propertyNames[inspection.propertyId] ?? "…"}
                  </SemiBoldText>
                  <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: meta.bg }}>
                    <MediumText className="text-xs" style={{ color: meta.color }}>
                      {meta.label}
                    </MediumText>
                  </View>
                </View>

                {inspection.errorMessage ? (
                  <RegularText className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                    {inspection.errorMessage}
                  </RegularText>
                ) : null}

                {isDraft ? (
                  <RegularText className="mt-1.5 text-xs text-neutral-400 dark:text-neutral-500">
                    Tap to resume
                  </RegularText>
                ) : null}

                {canRetry ? (
                  <Pressable
                    onPress={() => onRetry(inspection.id)}
                    disabled={retryingId === inspection.id}
                    className="mt-2 self-start rounded-full border border-amber-500 px-3 py-1"
                  >
                    {retryingId === inspection.id ? (
                      <ActivityIndicator size="small" color="#b45309" />
                    ) : (
                      <MediumText className="text-xs text-amber-700 dark:text-amber-400">
                        Retry
                      </MediumText>
                    )}
                  </Pressable>
                ) : null}
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}
