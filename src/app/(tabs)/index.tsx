import { SyncStatusBar } from "@/components/SyncStatusBar";
import { fetchProperties, type Property } from "@/lib/api/properties";
import { getCachedProperties, upsertProperties } from "@/lib/db/properties";
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const REGIONS = ["central", "eastern", "western", "northern"] as const;
const STATUSES = ["active", "inactive", "under_renovation"] as const;

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  inactive: "Inactive",
  under_renovation: "Under renovation",
};

const STATUS_COLOR: Record<string, string> = {
  active: "#16a34a",
  inactive: "#6b7280",
  under_renovation: "#f59e0b",
};

function formatLastInspected(iso: string | null) {
  if (!iso) return "Never inspected";
  return `Inspected ${new Date(iso).toLocaleDateString()}`;
}

export default function PropertiesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [search, setSearch] = useState("");
  const [region, setRegion] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [properties, setProperties] = useState<Property[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const isFirstRun = useRef(true);

  const filtersRef = useRef({ q: search.trim() || undefined, region, status });
  filtersRef.current = { q: search.trim() || undefined, region, status };

  const loadFromCache = useCallback(async () => {
    const cached = await getCachedProperties(filtersRef.current);
    setProperties(cached);
  }, []);

  const refreshFromNetwork = useCallback(async () => {
    setRefreshing(true);
    try {
      const page = await fetchProperties(filtersRef.current);
      // console.log("Fetched properties page:", JSON.stringify(page, null, 2));
      await upsertProperties(page.data);
      setNextCursor(page.nextCursor);
      await loadFromCache();
    } catch {
      // Offline, or the API's we show the cached data.
    } finally {
      setRefreshing(false);
    }
  }, [loadFromCache]);

  // Re-run search/filter against the local cache immediately (works
  // offline), then hit the network to pull in anything not cached yet
  // debounced on every subsequent filter change, but not on first mount,
  // so there's no artificial delay before the very first load starts and thins shwoing .
  useEffect(() => {
    loadFromCache();

    if (isFirstRun.current) {
      isFirstRun.current = false;
      refreshFromNetwork().finally(() => setInitialLoading(false));
      return;
    }

    const timer = setTimeout(refreshFromNetwork, 300);
    return () => clearTimeout(timer);
  }, [search, region, status, loadFromCache, refreshFromNetwork]);

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchProperties({
        ...filtersRef.current,
        cursor: nextCursor,
      });
      await upsertProperties(page.data);
      setNextCursor(page.nextCursor);
      await loadFromCache();
    } catch {
      // stay on what's cached; scrolling again or pull-to-refresh will retry
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <View className="flex-1 bg-white" style={{ paddingTop: insets.top + 12 }}>
      <View className="px-4">
        <TextInput
          className="rounded-full border border-neutral-300 px-4 py-2.5 font-league_regular text-base text-neutral-900"
          placeholderTextColor="#9ca3af"
          value={search}
          onChangeText={setSearch}
          placeholder="Search by name or address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <SyncStatusBar />
      </View>

      <View className="mt-3 flex-row flex-wrap gap-2 px-4">
        <FilterChip
          label="All regions"
          active={!region}
          onPress={() => setRegion(undefined)}
        />
        {REGIONS.map((r) => (
          <FilterChip
            key={r}
            label={r}
            active={region === r}
            onPress={() => setRegion(r)}
          />
        ))}
      </View>
      <View className="mt-2 flex-row flex-wrap gap-2 px-4 pb-4">
        <FilterChip
          label="All statuses"
          active={!status}
          onPress={() => setStatus(undefined)}
        />
        {STATUSES.map((s) => (
          <FilterChip
            key={s}
            label={STATUS_LABEL[s]}
            active={status === s}
            onPress={() => setStatus(s)}
          />
        ))}
      </View>

      <FlashList
        data={properties}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 16,
        }}
        onEndReached={loadMore}
        refreshing={refreshing}
        onRefresh={refreshFromNetwork}
        ListEmptyComponent={
          initialLoading ? (
            <View className="mt-12 items-center gap-2">
              <ActivityIndicator />
              <Text className="font-league_regular text-neutral-400">
                Loading properties…
              </Text>
            </View>
          ) : (
            <Text className="mt-12 text-center font-league_regular text-neutral-400">
              No properties match.
            </Text>
          )
        }
        ListFooterComponent={
          loadingMore ? <ActivityIndicator className="my-4" /> : null
        }
        renderItem={({ item }) => (
          <Pressable
            className="mb-3 rounded-2xl border border-neutral-200 bg-white p-4 active:bg-neutral-50"
            onPress={() => router.push(`/property/${item.id}`)}
          >
            <Text className="font-league_semi_bold text-base text-neutral-900">
              {item.name}
            </Text>
            <Text className="mt-0.5 font-league_regular text-sm text-neutral-500">
              {item.address ?? "No address on file"}
            </Text>
            <View className="mt-2 flex-row items-center gap-2">
              <View
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: STATUS_COLOR[item.status] }}
              />
              <Text className="font-league_regular text-xs text-neutral-500">
                {STATUS_LABEL[item.status]} ·{" "}
                {formatLastInspected(item.lastInspectedAt)}
              </Text>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

function FilterChip({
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
      className={`rounded-full border px-3 py-1.5 ${
        active ? "border-amber-500 bg-amber-50" : "border-neutral-300 bg-white"
      }`}
    >
      <Text
        className={`font-league_medium text-xs ${active ? "text-amber-700" : "text-neutral-600"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
