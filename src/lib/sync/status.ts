import { getInspectionsByStatus } from "@/lib/db/inspections";
import { create } from "zustand";

type SyncMetaState = {
  isOnline: boolean;
  pendingCount: number;
  setOnline: (online: boolean) => void;
  refreshPendingCount: () => Promise<void>;
};

export const useSyncMetaStore = create<SyncMetaState>((set) => ({
  isOnline: true,
  pendingCount: 0,

  setOnline: (online) => set({ isOnline: online }),

  // "Pending" here means anything not yet safely on the server, queued,
  // actively syncing, or stuck needing the agent's attention. Synced and
  // still-being-edited drafts don't count.
  refreshPendingCount: async () => {
    const [pending, syncing, conflict, failed] = await Promise.all([
      getInspectionsByStatus("pending_sync"),
      getInspectionsByStatus("syncing"),
      getInspectionsByStatus("conflict"),
      getInspectionsByStatus("failed"),
    ]);
    set({
      pendingCount:
        pending.length + syncing.length + conflict.length + failed.length,
    });
  },
}));
