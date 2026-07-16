import { fetchInspectionsPage } from "@/lib/api/inspections";
import { useSessionStore } from "@/lib/auth/session";
import {
  getInspectionsByStatus,
  updateInspectionSyncState,
} from "@/lib/db/inspections";
import { useSyncMetaStore } from "@/lib/sync/status";

const MAX_PAGES = 20;

function matchKey(propertyId: string, completedAt: number): string {
  return `${propertyId}|${completedAt}`;
}

export async function reconcileInspections(): Promise<void> {
  const agentId = useSessionStore.getState().session?.agentId;
  if (!agentId) return;

  const unconfirmed = (await getInspectionsByStatus("pending_sync")).filter(
    (i) => !i.serverId && i.completedAt != null,
  );
  if (unconfirmed.length === 0) return;

  const pendingByKey = new Map(
    unconfirmed.map((i) => [matchKey(i.propertyId, i.completedAt!), i]),
  );

  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES && pendingByKey.size > 0; page++) {
    let result;
    try {
      result = await fetchInspectionsPage(agentId, cursor);
    } catch {
      // Offline, or a transient failure — reconciliation just tries again
      // next time startAutoSync runs; nothing to correct in the meantime.
      return;
    }

    for (const serverInspection of result.data) {
      const key = matchKey(
        serverInspection.propertyId,
        serverInspection.completedAt,
      );
      const match = pendingByKey.get(key);
      if (match) {
        await updateInspectionSyncState(match.id, {
          status: "synced",
          serverId: serverInspection.id,
          errorMessage: null,
        });
        pendingByKey.delete(key);
      }
    }

    if (!result.nextCursor) break;
    cursor = result.nextCursor;
  }

  await useSyncMetaStore.getState().refreshPendingCount();
}
