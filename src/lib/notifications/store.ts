import { create } from "zustand";

export type NotificationType = "error" | "success" | "info";

type NotificationState = {
  visible: boolean;
  message: string;
  type: NotificationType;
  show: (message: string, type?: NotificationType) => void;
  hide: () => void;
};

export const useNotificationStore = create<NotificationState>((set) => ({
  visible: false,
  message: "",
  type: "info",
  show: (message, type = "info") => set({ visible: true, message, type }),
  hide: () => set({ visible: false }),
}));
