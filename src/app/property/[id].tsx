import { Button } from "@/components/Button";
import { BoldText } from "@/components/texts/BoldText";
import { MediumText } from "@/components/texts/MediumText";
import { RegularText } from "@/components/texts/RegularText";
import { SemiBoldText } from "@/components/texts/SemiBoldText";
import { fetchPropertyDetail, type PropertyDetail } from "@/lib/api/properties";
import { findOrCreateDraftInspection } from "@/lib/db/inspections";
import { getCachedPropertyDetail, upsertPropertyDetail } from "@/lib/db/properties";
import { timeAgo } from "@/lib/format";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  inactive: "Inactive",
  under_renovation: "Under renovation",
};

function formatLastInspected(iso: string | null) {
  if (!iso) return "Never inspected";
  const date = new Date(iso).toLocaleDateString();
  return `Last inspected ${date} (${timeAgo(iso)})`;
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
      const inspectionId = await findOrCreateDraftInspection(property);
      router.push(`/inspection/${inspectionId}`);
    } finally {
      setStartingInspection(false);
    }
  };

  if (loading && !property) {
    return (
      <View className="flex-1 items-center justify-center bg-white dark:bg-neutral-900">
        <ActivityIndicator />
      </View>
    );
  }

  if (!property) {
    return (
      <View className="flex-1 items-center justify-center bg-white p-6 dark:bg-neutral-900">
        <RegularText className="text-center text-neutral-500 dark:text-neutral-400">
          This property isn&apos;t available offline yet. Connect and try again.
        </RegularText>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-white dark:bg-neutral-900">
      <ScrollView className="flex-1 px-4 pt-4" contentContainerStyle={{ paddingBottom: 16 }}>
        <BoldText className="text-2xl">{property.name}</BoldText>
        <RegularText className="mt-1 text-base text-neutral-500 dark:text-neutral-400">
          {property.address ?? "No address on file"}
        </RegularText>

        <View className="mt-3 flex-row flex-wrap gap-2">
          <Badge label={STATUS_LABEL[property.status]} />
          <Badge label={property.region} />
          {property.unitCount != null ? <Badge label={`${property.unitCount} units`} /> : null}
        </View>

        <RegularText className="mt-3 text-sm text-neutral-500 dark:text-neutral-400">
          {formatLastInspected(property.lastInspectedAt)}
        </RegularText>

        <SemiBoldText className="mt-6 text-base">Rooms ({property.rooms.length})</SemiBoldText>
        {property.rooms.map((room) => (
          <View
            key={room.id}
            className="mt-2 rounded-xl border border-neutral-200 p-3 dark:border-neutral-700"
          >
            <MediumText className="text-sm text-neutral-800 dark:text-neutral-200">
              {room.label}
            </MediumText>
            <RegularText className="mt-1.5 text-xs text-neutral-400 dark:text-neutral-500">
              Floor {room.floor}
            </RegularText>
          </View>
        ))}
      </ScrollView>

      <View className="border-t border-neutral-100 px-4 py-3 dark:border-neutral-800">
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
    <View className="rounded-full bg-neutral-100 px-3 py-1 dark:bg-neutral-800">
      <MediumText className="text-xs text-neutral-600 dark:text-neutral-300">{label}</MediumText>
    </View>
  );
}
