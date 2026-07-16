import { BoldText } from "@/components/texts/BoldText";
import { MediumText } from "@/components/texts/MediumText";
import { RegularText } from "@/components/texts/RegularText";
import { SemiBoldText } from "@/components/texts/SemiBoldText";
import { fetchInspectionDetail, type ServerInspection } from "@/lib/api/inspections";
import { getCachedPropertyDetail } from "@/lib/db/properties";
import { getCachedServerInspection, upsertServerInspections } from "@/lib/db/serverInspections";
import { useColorScheme } from "nativewind";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";

type ConditionMeta = { color: string; bg: string };

const CONDITION_META_LIGHT: Record<string, ConditionMeta> = {
  Good: { color: "#15803d", bg: "#dcfce7" },
  Fair: { color: "#b45309", bg: "#fef3c7" },
  Poor: { color: "#b91c1c", bg: "#fee2e2" },
};

const CONDITION_META_DARK: Record<string, ConditionMeta> = {
  Good: { color: "#4ade80", bg: "#14532d" },
  Fair: { color: "#fbbf24", bg: "#78350f" },
  Poor: { color: "#f87171", bg: "#7f1d1d" },
};

export default function InspectionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colorScheme } = useColorScheme();
  const conditionMeta = colorScheme === "dark" ? CONDITION_META_DARK : CONDITION_META_LIGHT;

  const [inspection, setInspection] = useState<ServerInspection | null>(null);
  const [property, setProperty] = useState<Awaited<ReturnType<typeof getCachedPropertyDetail>> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // History rows already carry full room detail from the list fetch, so
      // the cache almost always has this by the time it's tapped — this
      // background refresh just covers a cold cache (e.g. deep link) or a
      // room being edited server-side since the list was last synced.
      const cached = await getCachedServerInspection(id);
      if (cached && !cancelled) {
        setInspection(cached);
        setLoading(false);
      }
      try {
        const fresh = await fetchInspectionDetail(id);
        await upsertServerInspections([fresh]);
        if (!cancelled) setInspection(fresh);
      } catch {
        // Offline, or a transient failure — the cached copy (if any) stays shown.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!inspection) return;
    let cancelled = false;
    getCachedPropertyDetail(inspection.propertyId).then((p) => {
      if (!cancelled) setProperty(p);
    });
    return () => {
      cancelled = true;
    };
  }, [inspection]);

  if (loading && !inspection) {
    return (
      <View className="flex-1 items-center justify-center bg-white dark:bg-neutral-900">
        <ActivityIndicator />
      </View>
    );
  }

  if (!inspection) {
    return (
      <View className="flex-1 items-center justify-center bg-white p-6 dark:bg-neutral-900">
        <RegularText className="text-center text-neutral-500 dark:text-neutral-400">
          This inspection isn&apos;t available offline yet. Connect and try again.
        </RegularText>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-white dark:bg-neutral-900">
      <ScrollView className="flex-1 px-4 pt-4" contentContainerStyle={{ paddingBottom: 16 }}>
        <BoldText className="text-2xl">{property?.name ?? "Unknown property"}</BoldText>
        <RegularText className="mt-1 text-base text-neutral-500 dark:text-neutral-400">
          {property?.address ?? "No address on file"}
        </RegularText>

        <RegularText className="mt-3 text-sm text-neutral-500 dark:text-neutral-400">
          Completed {new Date(inspection.completedAt * 1000).toLocaleDateString()}
        </RegularText>

        <SemiBoldText className="mt-6 text-base">
          Rooms ({inspection.rooms.length})
        </SemiBoldText>
        {inspection.rooms.map((room) => {
          const meta = conditionMeta[room.condition];
          const label = property?.rooms.find((r) => r.id === room.roomId)?.label ?? room.roomId;
          return (
            <View
              key={room.roomId}
              className="mt-2 rounded-xl border border-neutral-200 p-3 dark:border-neutral-700"
            >
              <View className="flex-row items-center justify-between">
                <MediumText className="text-sm text-neutral-800 dark:text-neutral-200">
                  {label}
                </MediumText>
                {meta ? (
                  <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: meta.bg }}>
                    <MediumText className="text-xs" style={{ color: meta.color }}>
                      {room.condition}
                    </MediumText>
                  </View>
                ) : null}
              </View>
              {room.notes ? (
                <RegularText className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                  {room.notes}
                </RegularText>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
