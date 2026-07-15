import { Button } from "@/components/Button";
import { MediumText } from "@/components/texts/MediumText";
import { RegularText } from "@/components/texts/RegularText";
import { SemiBoldText } from "@/components/texts/SemiBoldText";
import {
  completeInspection,
  getInspection,
  updateInspectionRooms,
  type Inspection,
  type InspectionRoom,
} from "@/lib/db/inspections";
import {
  addPhoto,
  deletePhoto,
  getPhotosForInspection,
  type Photo,
} from "@/lib/db/photos";
import { useNotificationStore } from "@/lib/notifications/store";
import { runSync } from "@/lib/sync/engine";
import { useSyncMetaStore } from "@/lib/sync/status";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

const CONDITIONS = ["Good", "Fair", "Poor"];

export default function InspectionFormScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const showNotification = useNotificationStore((s) => s.show);

  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [rooms, setRooms] = useState<InspectionRoom[]>([]);
  const [photosByRoom, setPhotosByRoom] = useState<Record<string, Photo[]>>({});
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);

  const skipNextSave = useRef(true);

  useEffect(() => {
    (async () => {
      const row = await getInspection(id);
      if (!row) {
        setLoading(false);
        return;
      }
      setInspection(row);
      setRooms(row.rooms);

      const photos = await getPhotosForInspection(id);
      const grouped: Record<string, Photo[]> = {};
      for (const photo of photos) {
        grouped[photo.roomId] = [...(grouped[photo.roomId] ?? []), photo];
      }
      setPhotosByRoom(grouped);
      setLoading(false);
    })();
  }, [id]);

  // Persist to SQLite on every change so an app kill mid-visit loses
  // nothing, skip the write this effect would otherwise fire for the
  // initial load itself.
  useEffect(() => {
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    if (rooms.length === 0) return;
    const timer = setTimeout(() => {
      updateInspectionRooms(id, rooms);
    }, 300);
    return () => clearTimeout(timer);
  }, [rooms, id]);

  const updateRoom = (roomId: string, patch: Partial<InspectionRoom>) => {
    setRooms((prev) =>
      prev.map((r) => (r.roomId === roomId ? { ...r, ...patch } : r)),
    );
  };

  const onAddPhoto = async (roomId: string) => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      showNotification(
        "Camera permission is required to capture evidence.",
        "error",
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.6 });
    if (result.canceled) return;
    const uri = result.assets[0].uri;
    const photo = await addPhoto(id, roomId, uri);
    setPhotosByRoom((prev) => ({
      ...prev,
      [roomId]: [...(prev[roomId] ?? []), photo],
    }));
  };

  const onRemovePhoto = async (roomId: string, photoId: string) => {
    await deletePhoto(photoId);
    setPhotosByRoom((prev) => ({
      ...prev,
      [roomId]: (prev[roomId] ?? []).filter((p) => p.id !== photoId),
    }));
  };

  const allConditionsSet = rooms.length > 0 && rooms.every((r) => r.condition);

  const onComplete = async () => {
    setCompleting(true);
    try {
      await updateInspectionRooms(id, rooms);
      await completeInspection(id);
      await useSyncMetaStore.getState().refreshPendingCount();
      showNotification("Inspection queued for sync.", "success");
      router.back();

      runSync();
    } finally {
      setCompleting(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white dark:bg-neutral-900">
        <ActivityIndicator />
      </View>
    );
  }

  if (!inspection) {
    return (
      <View className="flex-1 items-center justify-center bg-white p-6 dark:bg-neutral-900">
        <RegularText className="text-neutral-500 dark:text-neutral-400">
          Draft inspection not found.
        </RegularText>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-white dark:bg-neutral-900">
      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 16 }}
      >
        {rooms.map((room) => (
          <View
            key={room.roomId}
            className="mb-4 rounded-2xl border border-neutral-200 p-4 dark:border-neutral-700"
          >
            <SemiBoldText className="text-base">{room.label}</SemiBoldText>
            <RegularText className="mb-3 text-xs text-neutral-400 dark:text-neutral-500">
              Floor {room.floor}
            </RegularText>

            <View className="flex-row gap-2">
              {CONDITIONS.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => updateRoom(room.roomId, { condition: c })}
                  className={`rounded-full border px-3 py-1.5 ${
                    room.condition === c
                      ? "border-amber-500 bg-amber-50 dark:bg-amber-500/20"
                      : "border-neutral-300 bg-white dark:border-neutral-700 dark:bg-neutral-800"
                  }`}
                >
                  <MediumText
                    className={`text-xs ${
                      room.condition === c
                        ? "text-amber-700 dark:text-amber-400"
                        : "text-neutral-600 dark:text-neutral-400"
                    }`}
                  >
                    {c}
                  </MediumText>
                </Pressable>
              ))}
            </View>

            <TextInput
              className="mt-3 rounded-lg border border-neutral-300 p-3 font-league_regular text-sm text-neutral-900 dark:border-neutral-700 dark:text-neutral-100"
              placeholderTextColor="#9ca3af"
              value={room.notes}
              onChangeText={(text) => updateRoom(room.roomId, { notes: text })}
              placeholder="Notes"
              multiline
              numberOfLines={3}
            />

            <View className="mt-3 flex-row flex-wrap gap-2">
              {(photosByRoom[room.roomId] ?? []).map((photo) => (
                <View key={photo.id} className="relative">
                  <Image
                    source={{ uri: photo.localUri }}
                    style={{ width: 64, height: 64, borderRadius: 8 }}
                  />
                  <Pressable
                    onPress={() => onRemovePhoto(room.roomId, photo.id)}
                    className="absolute -right-1.5 -top-1.5 h-5 w-5 items-center justify-center rounded-full bg-neutral-900"
                    hitSlop={8}
                  >
                    <Text className="text-xs text-white">×</Text>
                  </Pressable>
                </View>
              ))}
              <Pressable
                onPress={() => onAddPhoto(room.roomId)}
                className="h-16 w-16 items-center justify-center rounded-lg border border-dashed border-neutral-300 dark:border-neutral-600"
              >
                <MediumText className="text-xs text-neutral-500 dark:text-neutral-400">
                  + Photo
                </MediumText>
              </Pressable>
            </View>
          </View>
        ))}
      </ScrollView>

      <View className="gap-1 border-t border-neutral-100 px-4 py-3 dark:border-neutral-800">
        {!allConditionsSet ? (
          <RegularText className="text-center text-xs text-neutral-400 dark:text-neutral-500">
            Set a condition for every room to finish.
          </RegularText>
        ) : null}
        <Button
          title="Complete inspection"
          onPress={onComplete}
          loading={completing}
          disabled={!allConditionsSet}
        />
      </View>
    </View>
  );
}
