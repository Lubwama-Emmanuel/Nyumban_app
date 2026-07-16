import { ApiError } from "@/lib/api/client";
import {
  submitInspection,
  type SubmitInspectionPayload,
} from "@/lib/api/inspections";
import { uploadPhoto } from "@/lib/api/photos";
import {
  normalizePropertyDetail,
  type RawPropertyDetail,
} from "@/lib/api/properties";
import {
  getInspectionsByStatus,
  updateInspectionSyncState,
  type Inspection,
} from "@/lib/db/inspections";
import {
  getPhotosForInspection,
  markPhotoStatus,
  markPhotoUploaded,
  type Photo,
} from "@/lib/db/photos";
import { upsertPropertyDetail } from "@/lib/db/properties";
import { reconcileInspections } from "@/lib/sync/reconcile";
import { useSyncMetaStore } from "@/lib/sync/status";
import NetInfo from "@react-native-community/netinfo";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const PHOTO_UPLOAD_ATTEMPTS = 3;

async function uploadPhotoWithRetry(
  photo: Photo,
): Promise<"uploaded" | "failed" | "transient"> {
  for (let attempt = 0; attempt < PHOTO_UPLOAD_ATTEMPTS; attempt++) {
    try {
      const result = await uploadPhoto(photo.localUri);

      await markPhotoUploaded(photo.id, result.id);
      return "uploaded";
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.status === 413 || err.status === 507)
      ) {
        await markPhotoStatus(photo.id, "failed");
        return "failed";
      }
      if (attempt === PHOTO_UPLOAD_ATTEMPTS - 1) {
        return "transient";
      }
      // Respect the server's actual Retry-After on a 429 rather than
      // guessing with a fixed backoff — this endpoint bypasses apiRequest
      // entirely (see api/photos.ts), so nothing else does this for us.
      const waitMs =
        err instanceof ApiError && err.status === 429 && err.retryAfterSeconds
          ? err.retryAfterSeconds * 1000
          : 300 * 2 ** attempt;
      await sleep(waitMs);
    }
  }
  return "transient";
}

async function syncOneInspection(
  inspection: Inspection,
): Promise<"continue" | "stop"> {
  await updateInspectionSyncState(inspection.id, { status: "syncing" });

  try {
    const photos = await getPhotosForInspection(inspection.id);
    const queued = photos.filter((p) => p.status === "queued");

    // Photos must exist on the server before an inspection can reference
    // them — upload every queued photo for this inspection first.
    for (const photo of queued) {
      const outcome = await uploadPhotoWithRetry(photo);
      if (outcome === "transient") {
        await updateInspectionSyncState(inspection.id, {
          status: "pending_sync",
          errorMessage: "A photo failed to upload. Will retry automatically.",
        });
        return "stop";
      }
    }

    const freshPhotos = await getPhotosForInspection(inspection.id);
    const photosByRoom = new Map<string, string[]>();
    for (const photo of freshPhotos) {
      if (photo.status === "uploaded" && photo.serverId) {
        const list = photosByRoom.get(photo.roomId) ?? [];
        list.push(photo.serverId);
        photosByRoom.set(photo.roomId, list);
      }
    }

    const payload: SubmitInspectionPayload = {
      propertyId: inspection.propertyId,
      propertyVersion: inspection.propertyVersion,
      type: inspection.type,
      completedAt: inspection.completedAt ?? Math.floor(Date.now() / 1000),
      rooms: inspection.rooms.map((r) => ({
        roomId: r.roomId,
        condition: r.condition,
        notes: r.notes,
        photoIds: photosByRoom.get(r.roomId) ?? [],
      })),
    };

    const result = await submitInspection(payload, inspection.idempotencyKey);
    await updateInspectionSyncState(inspection.id, {
      status: "synced",
      serverId: result.id,
      errorMessage: null,
    });
    return "continue";
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      // Body is the current property record refresh the cache so the
      // next retry (after the agent reviews and re-submits) uses the
      // correct version, but don't auto-resubmit: someone else's write
      // is a business fact the agent should see, not paper over.
      const currentProperty = normalizePropertyDetail(
        err.body as RawPropertyDetail,
      );
      await upsertPropertyDetail(currentProperty);
      await updateInspectionSyncState(inspection.id, {
        status: "conflict",
        propertyVersion: currentProperty.version,
        errorMessage:
          "This property changed since you read it. Review and retry.",
      });
      return "continue";
    }

    if (err instanceof ApiError && err.status === 422) {
      const body = err.body as { errors?: Record<string, string> };
      const message = body.errors
        ? Object.entries(body.errors)
            .map(([field, msg]) => `${field}: ${msg}`)
            .join("; ")
        : "Validation failed.";
      await updateInspectionSyncState(inspection.id, {
        status: "failed",
        errorMessage: message,
      });
      return "continue";
    }

    const message =
      err instanceof ApiError
        ? `Couldn't sync yet (server said ${err.status}). Will retry automatically.`
        : "Couldn't reach the server. Will retry when back online.";
    await updateInspectionSyncState(inspection.id, {
      status: "pending_sync",
      errorMessage: message,
    });
    return "stop";
  }
}

let isSyncing = false;

export async function runSync(): Promise<void> {
  if (isSyncing) return;
  isSyncing = true;
  try {
    const pending = await getInspectionsByStatus("pending_sync");
    await useSyncMetaStore.getState().refreshPendingCount();
    for (const inspection of pending) {
      const outcome = await syncOneInspection(inspection);
      await useSyncMetaStore.getState().refreshPendingCount();
      if (outcome === "stop") break;
    }
  } finally {
    isSyncing = false;
  }
}

export async function resolveConflict(inspectionId: string): Promise<void> {
  await updateInspectionSyncState(inspectionId, {
    status: "pending_sync",
    errorMessage: null,
  });
  await useSyncMetaStore.getState().refreshPendingCount();
}

// Runs once immediately (in case there's leftover work from a previous sessions

export function startAutoSync(): () => void {
  reconcileInspections().finally(() => runSync());
  const unsubscribe = NetInfo.addEventListener((state) => {
    useSyncMetaStore.getState().setOnline(Boolean(state.isConnected));
    if (state.isConnected) {
      runSync();
    }
  });
  return unsubscribe;
}
