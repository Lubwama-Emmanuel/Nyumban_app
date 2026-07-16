import { Button } from "@/components/Button";
import { SyncStatusBar } from "@/components/SyncStatusBar";
import { MediumText } from "@/components/texts/MediumText";
import { RegularText } from "@/components/texts/RegularText";
import { SemiBoldText } from "@/components/texts/SemiBoldText";
import { fetchProperties, type Property } from "@/lib/api/properties";
import { getCachedProperties, upsertProperties } from "@/lib/db/properties";
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const BACK_TO_TOP_THRESHOLD = 400;

const REGIONS = ["central", "eastern", "western", "northern"] as const;
const STATUSES = ["active", "inactive", "under_renovation"] as const;

type StatusMeta = { label: string; color: string; bg: string };

const STATUS_META_LIGHT: Record<string, StatusMeta> = {
  active: { label: "Active", color: "#15803d", bg: "#dcfce7" },
  inactive: { label: "Inactive", color: "#6b7280", bg: "#f3f4f6" },
  under_renovation: {
    label: "Under renovation",
    color: "#b45309",
    bg: "#fef3c7",
  },
};

const STATUS_META_DARK: Record<string, StatusMeta> = {
  active: { label: "Active", color: "#4ade80", bg: "#14532d" },
  inactive: { label: "Inactive", color: "#a1a1aa", bg: "#27272a" },
  under_renovation: {
    label: "Under renovation",
    color: "#fbbf24",
    bg: "#78350f",
  },
};

function formatLastInspected(iso: string | null) {
  if (!iso) return "Never inspected";
  return `Inspected ${new Date(iso).toLocaleDateString()}`;
}

export default function PropertiesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const statusMeta = isDark ? STATUS_META_DARK : STATUS_META_LIGHT;
  const listRef = useRef<FlashListRef<Property>>(null);
  const filterSheetRef = useRef<BottomSheetModal>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const [search, setSearch] = useState("");
  const [region, setRegion] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [properties, setProperties] = useState<Property[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const isFirstRun = useRef(true);
  const hasActiveFilters = Boolean(region || status);

  const filtersRef = useRef({ q: search.trim() || undefined, region, status });

  const loadFromCache = useCallback(async () => {
    const cached = await getCachedProperties(filtersRef.current);
    setProperties(cached);
  }, []);

  const refreshFromNetwork = useCallback(async () => {
    setRefreshing(true);
    try {
      const page = await fetchProperties(filtersRef.current);
      await upsertProperties(page.data);
      setNextCursor(page.nextCursor);
      await loadFromCache();
    } catch {
      // Offline, or the API's ~8% random failure — cached data still shows.
    } finally {
      setRefreshing(false);
    }
  }, [loadFromCache]);

  // Re-run search/filter against the local cache immediately (works
  // offline), then hit the network to pull in anything not cached yet —
  // debounced on every subsequent filter change, but not on first mount,
  // so there's no artificial delay before the very first load starts.
  useEffect(() => {
    filtersRef.current = { q: search.trim() || undefined, region, status };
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

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
      />
    ),
    [],
  );

  return (
    <View
      className="flex-1 bg-white dark:bg-neutral-900"
      style={{ paddingTop: insets.top + 12 }}
    >
      <View className="px-4">
        <View className="flex-row items-center gap-2">
          <TextInput
            className="flex-1 rounded-full border border-neutral-300 px-4 py-2.5 font-league_regular text-base text-neutral-900 dark:border-neutral-700 dark:text-neutral-100"
            placeholderTextColor="#9ca3af"
            value={search}
            onChangeText={setSearch}
            placeholder="Search by name or address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Pressable
            onPress={() => filterSheetRef.current?.present()}
            className="h-11 w-11 items-center justify-center rounded-full border border-neutral-300 dark:border-neutral-700"
          >
            <Ionicons
              name="options-outline"
              size={20}
              color={isDark ? "#e5e5e5" : "#404040"}
            />
            {hasActiveFilters ? (
              <View className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-500" />
            ) : null}
          </Pressable>
        </View>
        <SyncStatusBar />
      </View>

      <FlashList
        ref={listRef}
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
        onScroll={(e) => {
          setShowBackToTop(
            e.nativeEvent.contentOffset.y > BACK_TO_TOP_THRESHOLD,
          );
        }}
        scrollEventThrottle={16}
        ListEmptyComponent={
          initialLoading ? (
            <View className="mt-12 items-center gap-2">
              <ActivityIndicator />
              <RegularText className="text-neutral-400 dark:text-neutral-500">
                Loading properties…
              </RegularText>
            </View>
          ) : (
            <RegularText className="mt-12 text-center text-neutral-400 dark:text-neutral-500">
              No properties match.
            </RegularText>
          )
        }
        ListFooterComponent={
          loadingMore ? <ActivityIndicator className="my-4" /> : null
        }
        renderItem={({ item }) => (
          <Pressable
            className="mb-3 rounded-2xl border border-neutral-200 bg-white p-4 active:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:active:bg-neutral-700"
            onPress={() => router.push(`/property/${item.id}`)}
          >
            <SemiBoldText className="text-base">{item.name}</SemiBoldText>
            <RegularText className="mt-0.5 text-sm text-neutral-500 dark:text-neutral-400">
              {item.address ?? "No address on file"}
            </RegularText>
            <View className="mt-2 flex-row items-center gap-2">
              <View
                className="rounded-full px-2 py-0.5"
                style={{ backgroundColor: statusMeta[item.status].bg }}
              >
                <MediumText
                  className="text-xs"
                  style={{ color: statusMeta[item.status].color }}
                >
                  {statusMeta[item.status].label}
                </MediumText>
              </View>
              <RegularText className="text-xs text-neutral-500 dark:text-neutral-400">
                {formatLastInspected(item.lastInspectedAt)}
              </RegularText>
            </View>
          </Pressable>
        )}
      />

      {showBackToTop ? (
        <Pressable
          onPress={() => listRef.current?.scrollToTop({ animated: true })}
          className="absolute bottom-6 right-4 h-12 w-12 items-center justify-center rounded-full bg-amber-500 active:bg-amber-600"
          style={{
            shadowColor: "#000",
            shadowOpacity: 0.2,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 3 },
            elevation: 5,
          }}
        >
          <Ionicons name="arrow-up" size={22} color="#ffffff" />
        </Pressable>
      ) : null}

      <BottomSheetModal
        ref={filterSheetRef}
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: isDark ? "#171717" : "#ffffff" }}
        handleIndicatorStyle={{
          backgroundColor: isDark ? "#525252" : "#d4d4d4",
        }}
      >
        <BottomSheetView
          style={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 16 }}
        >
          <SemiBoldText className="text-base">Filters</SemiBoldText>

          <MediumText className="mt-4 text-xs text-neutral-400 dark:text-neutral-500">
            REGION
          </MediumText>
          <View className="mt-2 flex-row flex-wrap gap-2">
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

          <MediumText className="mt-4 text-xs text-neutral-400 dark:text-neutral-500">
            STATUS
          </MediumText>
          <View className="mt-2 flex-row flex-wrap gap-2">
            <FilterChip
              label="All statuses"
              active={!status}
              onPress={() => setStatus(undefined)}
            />
            {STATUSES.map((s) => (
              <FilterChip
                key={s}
                label={statusMeta[s].label}
                active={status === s}
                onPress={() => setStatus(s)}
              />
            ))}
          </View>

          <View className="mt-6">
            <Button
              title="Done"
              onPress={() => filterSheetRef.current?.dismiss()}
            />
          </View>
        </BottomSheetView>
      </BottomSheetModal>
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
        active
          ? "border-amber-500 bg-amber-50 dark:bg-amber-500/20"
          : "border-neutral-300 bg-white dark:border-neutral-700 dark:bg-neutral-800"
      }`}
    >
      <MediumText
        className={`text-xs ${
          active
            ? "text-amber-700 dark:text-amber-400"
            : "text-neutral-600 dark:text-neutral-400"
        }`}
      >
        {label}
      </MediumText>
    </Pressable>
  );
}
