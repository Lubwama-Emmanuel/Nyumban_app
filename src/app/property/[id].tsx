import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import {
  fetchPropertyDetail,
  type PropertyDetail,
  type Room,
} from "@/lib/api/properties";
import { createDraftInspection } from "@/lib/db/inspections";
import {
  getCachedPropertyDetail,
  upsertPropertyDetail,
} from "@/lib/db/properties";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  inactive: "Inactive",
  under_renovation: "Under renovation",
};

const ROOM_SKELETON_COUNT = 4;
const SKELETON_ROOMS: Room[] = Array.from(
  { length: ROOM_SKELETON_COUNT },
  (_, i) => ({
    id: `skeleton-${i}`,
    label: "",
    floor: 0,
  }),
);

function formatLastInspected(iso: string | null) {
  if (!iso) return "Never inspected";
  return `Last inspected ${new Date(iso).toLocaleDateString()}`;
}

export default function PropertyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [property, setProperty] = useState<PropertyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [startingInspection, setStartingInspection] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const cached = await getCachedPropertyDetail(id);
      if (cached && !cancelled) {
        setProperty(cached);
        setLoading(false);
      }
      try {
        const fresh = await fetchPropertyDetail(id);
        await upsertPropertyDetail(fresh);
        if (!cancelled) setProperty(fresh);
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

  const onStartInspection = async () => {
    if (!property) return;
    setStartingInspection(true);
    try {
      const inspectionId = await createDraftInspection(property);
      router.push(`/inspection/${inspectionId}`);
    } finally {
      setStartingInspection(false);
    }
  };

  // Nothing cached and the network attempt already finished (offline, or a
  // failure) a permanent state, not just "still loading", so it gets its
  // own message rather than a skeleton that would shimmer forever.
  if (!property && !loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white p-6">
        <Text className="text-center font-league_regular text-neutral-500">
          This property isn't available offline yet. Connect and try again.
        </Text>
      </View>
    );
  }

  const rooms = property?.rooms ?? SKELETON_ROOMS;

  return (
    <View className="flex-1 bg-white">
      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 16 }}
      >
        <Skeleton.Group show={!property}>
          <Skeleton width={220} height={26} radius={6}>
            {property ? (
              <Text className="font-league_bold text-2xl text-neutral-900">
                {property.name}
              </Text>
            ) : null}
          </Skeleton>

          <View className="mt-2">
            <Skeleton width={160} height={16} radius={4}>
              {property ? (
                <Text className="font-league_regular text-base text-neutral-500">
                  {property.address ?? "No address on file"}
                </Text>
              ) : null}
            </Skeleton>
          </View>

          <View className="mt-3 flex-row flex-wrap gap-2">
            <Skeleton width={70} height={24} radius="round">
              {property ? (
                <Badge label={STATUS_LABEL[property.status]} />
              ) : null}
            </Skeleton>
            <Skeleton width={70} height={24} radius="round">
              {property ? <Badge label={property.region} /> : null}
            </Skeleton>
          </View>

          <View className="mt-3">
            <Skeleton width={140} height={14} radius={4}>
              {property ? (
                <Text className="font-league_regular text-sm text-neutral-500">
                  {formatLastInspected(property.lastInspectedAt)}
                </Text>
              ) : null}
            </Skeleton>
          </View>

          <Text className="mt-6 font-league_semi_bold text-base text-neutral-900">
            Rooms {property ? `(${property.rooms.length})` : ""}
          </Text>
          {rooms.map((room) => (
            <View key={room.id} className="mt-2">
              <Skeleton width="100%" height={64} radius={12}>
                {property ? (
                  <View className="rounded-xl border border-neutral-200 p-3">
                    <Text className="font-league_medium text-sm text-neutral-800">
                      {room.label}
                    </Text>
                    <Text className="mt-1.5 font-league_regular text-xs text-neutral-400">
                      Floor {room.floor}
                    </Text>
                  </View>
                ) : null}
              </Skeleton>
            </View>
          ))}
        </Skeleton.Group>
      </ScrollView>

      <View className="border-t border-neutral-100 px-4 py-3">
        <Button
          title="Start inspection"
          onPress={onStartInspection}
          loading={startingInspection}
          disabled={!property}
        />
      </View>
    </View>
  );
}

function Badge({ label }: { label: string }) {
  return (
    <View className="rounded-full bg-neutral-100 px-3 py-1">
      <Text className="font-league_medium text-xs text-neutral-600">
        {label}
      </Text>
    </View>
  );
}
