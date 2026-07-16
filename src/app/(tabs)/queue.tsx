import { SyncStatusBar } from "@/components/SyncStatusBar";
import { BoldText } from "@/components/texts/BoldText";
import { MediumText } from "@/components/texts/MediumText";
import { RegularText } from "@/components/texts/RegularText";
import { SemiBoldText } from "@/components/texts/SemiBoldText";
import { fetchInspectionsPage, type ServerInspection } from "@/lib/api/inspections";
import { useSessionStore } from "@/lib/auth/session";
import {
  getInspectionsByStatus,
  type Inspection,
  type InspectionStatus,
} from "@/lib/db/inspections";
import { getCachedPropertyDetail } from "@/lib/db/properties";
import { getCachedServerInspections, upsertServerInspections } from "@/lib/db/serverInspections";
import { resolveConflict, runSync } from "@/lib/sync/engine";
import { reconcileInspections } from "@/lib/sync/reconcile";
import { FlashList } from "@shopify/flash-list";
import { useFocusEffect, useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Everything except "synced" — once reconciliation or the sync engine
// confirms an item, it graduates out of Drafts and is only shown in the
// "All" tab (sourced from the server), not duplicated in both.
const DRAFT_STATUSES: InspectionStatus[] = [
  "draft",
  "pending_sync",
  "syncing",
  "conflict",
  "failed",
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
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<"drafts" | "all">("drafts");

  return (
    <View className="flex-1 bg-white dark:bg-neutral-900" style={{ paddingTop: insets.top + 12 }}>
      <View className="px-4">
        <BoldText className="text-2xl">Inspections</BoldText>
        <SyncStatusBar />
        <View className="mt-3 flex-row gap-2">
          <TabButton
            label="Drafts"
            active={activeTab === "drafts"}
            onPress={() => setActiveTab("drafts")}
          />
          <TabButton label="All" active={activeTab === "all"} onPress={() => setActiveTab("all")} />
        </View>
      </View>

      {activeTab === "drafts" ? <DraftsTab /> : <HistoryTab />}
    </View>
  );
}

function TabButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`rounded-full border px-4 py-1.5 ${
        active
          ? "border-amber-500 bg-amber-50 dark:bg-amber-500/20"
          : "border-neutral-300 bg-white dark:border-neutral-700 dark:bg-neutral-800"
      }`}
    >
      <MediumText
        className={`text-xs ${
          active ? "text-amber-700 dark:text-amber-400" : "text-neutral-600 dark:text-neutral-400"
        }`}
      >
        {label}
      </MediumText>
    </Pressable>
  );
}

function DraftsTab() {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const statusMeta = colorScheme === "dark" ? STATUS_META_DARK : STATUS_META_LIGHT;
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [propertyNames, setPropertyNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    // Cheap no-op when nothing's actually unconfirmed — cross-checks any
    // pending_sync item against the server before showing the list, so a
    // submission that succeeded despite a lost response isn't shown stuck.
    await reconcileInspections();
    const lists = await Promise.all(DRAFT_STATUSES.map((s) => getInspectionsByStatus(s)));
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

  const onRetry = async (id: string, status: InspectionStatus) => {
    setRetryingId(id);
    try {
      if (status === "conflict") {
        await resolveConflict(id);
      }
      await runSync();
      await load();
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <ScrollView
      className="flex-1 px-4"
      contentContainerStyle={{ paddingTop: 12, paddingBottom: 16 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
    >
      {inspections.length === 0 ? (
        <RegularText className="mt-12 text-center text-neutral-400 dark:text-neutral-500">
          No drafts in progress.
        </RegularText>
      ) : (
        inspections.map((inspection) => {
          const meta = statusMeta[inspection.status];
          const canRetry =
            inspection.status === "conflict" ||
            inspection.status === "failed" ||
            inspection.status === "pending_sync";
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
                  onPress={() => onRetry(inspection.id, inspection.status)}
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
  );
}

function HistoryTab() {
  const router = useRouter();
  const [history, setHistory] = useState<ServerInspection[]>([]);
  const [propertyNames, setPropertyNames] = useState<Record<string, string>>({});
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const resolveNames = useCallback(async (items: ServerInspection[]) => {
    const uniqueIds = [...new Set(items.map((i) => i.propertyId))];
    const details = await Promise.all(uniqueIds.map((id) => getCachedPropertyDetail(id)));
    setPropertyNames((prev) => {
      const next = { ...prev };
      uniqueIds.forEach((id, i) => {
        next[id] = details[i]?.name ?? "Unknown property";
      });
      return next;
    });
  }, []);

  const loadFromCache = useCallback(async () => {
    const cached = await getCachedServerInspections();
    setHistory(cached);
    await resolveNames(cached);
  }, [resolveNames]);

  const refreshFromNetwork = useCallback(async () => {
    const agentId = useSessionStore.getState().session?.agentId;
    if (!agentId) return;
    setRefreshing(true);
    try {
      const page = await fetchInspectionsPage(agentId);
      await upsertServerInspections(page.data);
      setNextCursor(page.nextCursor);
      await loadFromCache();
    } catch {
      // Offline, or a transient failure — cached history still shows.
    } finally {
      setRefreshing(false);
    }
  }, [loadFromCache]);

  useEffect(() => {
    // loadFromCache/refreshFromNetwork are useCallback-stabilized with no
    // reactive inputs (unlike Home's equivalent effect, which legitimately
    // depends on changing search/region/status), so this only ever runs
    // once per mount — a deliberate fetch-on-mount effect, not the
    // re-render-loop pattern this rule is meant to catch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadFromCache();
    refreshFromNetwork().finally(() => setInitialLoading(false));
  }, [loadFromCache, refreshFromNetwork]);

  const loadMore = async () => {
    const agentId = useSessionStore.getState().session?.agentId;
    if (!agentId || !nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchInspectionsPage(agentId, nextCursor);
      await upsertServerInspections(page.data);
      setNextCursor(page.nextCursor);
      await loadFromCache();
    } catch {
      // stay on what's cached; pull-to-refresh or scrolling again will retry
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <FlashList
      data={history}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 }}
      onEndReached={loadMore}
      refreshing={refreshing}
      onRefresh={refreshFromNetwork}
      ListEmptyComponent={
        initialLoading ? (
          <View className="mt-12 items-center gap-2">
            <ActivityIndicator />
            <RegularText className="text-neutral-400 dark:text-neutral-500">
              Loading history…
            </RegularText>
          </View>
        ) : (
          <RegularText className="mt-12 text-center text-neutral-400 dark:text-neutral-500">
            No submitted inspections yet.
          </RegularText>
        )
      }
      ListFooterComponent={loadingMore ? <ActivityIndicator className="my-4" /> : null}
      renderItem={({ item }) => (
        <Pressable
          onPress={() => router.push(`/inspection-detail/${item.id}`)}
          className="mb-3 rounded-2xl border border-neutral-200 p-4 dark:border-neutral-700"
        >
          <SemiBoldText className="text-sm">{propertyNames[item.propertyId] ?? "…"}</SemiBoldText>
          <RegularText className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {item.rooms.length} room{item.rooms.length === 1 ? "" : "s"} ·{" "}
            {new Date(item.completedAt * 1000).toLocaleDateString()}
          </RegularText>
        </Pressable>
      )}
    />
  );
}
