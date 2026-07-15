import { SyncStatusBar } from "@/components/SyncStatusBar";
import {
  getInspectionsByStatus,
  type Inspection,
  type InspectionStatus,
} from "@/lib/db/inspections";
import { getCachedPropertyDetail } from "@/lib/db/properties";
import { resolveConflict, runSync } from "@/lib/sync/engine";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ALL_STATUSES: InspectionStatus[] = [
  "draft",
  "pending_sync",
  "syncing",
  "conflict",
  "failed",
  "synced",
];

const STATUS_META: Record<InspectionStatus, { label: string; color: string; bg: string }> = {
  draft: { label: "In progress", color: "#6b7280", bg: "#f3f4f6" },
  pending_sync: { label: "Pending", color: "#b45309", bg: "#fef3c7" },
  syncing: { label: "Syncing", color: "#b45309", bg: "#fef3c7" },
  synced: { label: "Synced", color: "#15803d", bg: "#dcfce7" },
  conflict: { label: "Conflict", color: "#b91c1c", bg: "#fee2e2" },
  failed: { label: "Failed", color: "#b91c1c", bg: "#fee2e2" },
};

export default function QueueScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
    <View className="flex-1 bg-white" style={{ paddingTop: insets.top + 12 }}>
      <View className="px-4">
        <Text className="font-league_bold text-2xl text-neutral-900">Inspections</Text>
        <SyncStatusBar />
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 16 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      >
        {inspections.length === 0 ? (
          <Text className="mt-12 text-center font-league_regular text-neutral-400">
            No inspections yet.
          </Text>
        ) : (
          inspections.map((inspection) => {
            const meta = STATUS_META[inspection.status];
            const canRetry = inspection.status === "conflict" || inspection.status === "failed";
            const isDraft = inspection.status === "draft";

            return (
              <Pressable
                key={inspection.id}
                onPress={() => {
                  if (isDraft) router.push(`/inspection/${inspection.id}`);
                }}
                className="mb-3 rounded-2xl border border-neutral-200 p-4"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="flex-1 font-league_semi_bold text-sm text-neutral-900">
                    {propertyNames[inspection.propertyId] ?? "…"}
                  </Text>
                  <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: meta.bg }}>
                    <Text className="font-league_medium text-xs" style={{ color: meta.color }}>
                      {meta.label}
                    </Text>
                  </View>
                </View>

                {inspection.errorMessage ? (
                  <Text className="mt-1.5 font-league_regular text-xs text-neutral-500">
                    {inspection.errorMessage}
                  </Text>
                ) : null}

                {isDraft ? (
                  <Text className="mt-1.5 font-league_regular text-xs text-neutral-400">
                    Tap to resume
                  </Text>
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
                      <Text className="font-league_medium text-xs text-amber-700">Retry</Text>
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
