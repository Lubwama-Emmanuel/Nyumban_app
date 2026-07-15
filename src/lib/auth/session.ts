import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { API_BASE_URL, ASSESSMENT_KEY } from "@/lib/api/config";

const STORAGE_KEY = "nyumban.session";

export type StoredSession = {
  accessToken: string;
  accessTokenExpiresAt: number;
  refreshToken: string;
  agentId: string;
  displayName: string;
  assignedRegion: string;
};

type TokenPairResponse = {
  access_token: string;
  refreshToken: string;
  expires_in: number;
  agent: { id: string; display_name: string; assignedRegion: string };
};

export class AuthError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function requestTokenPair(
  path: "/auth/login" | "/auth/refresh",
  body: object
): Promise<StoredSession> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Assessment-Key": ASSESSMENT_KEY!,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new AuthError(res.status, errorBody.error ?? "Request failed");
  }

  const data: TokenPairResponse = await res.json();
  return {
    accessToken: data.access_token,
    accessTokenExpiresAt: Date.now() + data.expires_in * 1000,
    refreshToken: data.refreshToken,
    agentId: data.agent.id,
    displayName: data.agent.display_name,
    assignedRegion: data.agent.assignedRegion,
  };
}

async function persistSession(session: StoredSession) {
  await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(session));
}

async function loadPersistedSession(): Promise<StoredSession | null> {
  const raw = await SecureStore.getItemAsync(STORAGE_KEY);
  return raw ? JSON.parse(raw) : null;
}

async function clearPersistedSession() {
  await SecureStore.deleteItemAsync(STORAGE_KEY);
}

type SessionStatus = "bootstrapping" | "signedOut" | "signedIn";

type SessionState = {
  status: SessionStatus;
  session: StoredSession | null;
  error: string | null;
  bootstrap: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<StoredSession>;
};

export const useSessionStore = create<SessionState>((set, get) => ({
  status: "bootstrapping",
  session: null,
  error: null,

  // Exchanges the stored refresh token for a new pair and updates both
  // SecureStore and the store. Used on launch (refresh is almost always
  // needed since the access token only lives 15 minutes) and by the API
  // client whenever a call notices the access token has expired.
  refresh: async () => {
    const current = get().session;
    if (!current) {
      set({ status: "signedOut", session: null });
      throw new AuthError(401, "No session to refresh");
    }
    try {
      const refreshed = await requestTokenPair("/auth/refresh", {
        refreshToken: current.refreshToken,
      });
      await persistSession(refreshed);
      set({ status: "signedIn", session: refreshed });
      return refreshed;
    } catch (err) {
      // A spent/expired refresh token kills the whole session server-side —
      // there's no recovery short of signing in again.
      await clearPersistedSession();
      set({ status: "signedOut", session: null });
      throw err;
    }
  },

  bootstrap: async () => {
    const stored = await loadPersistedSession();
    if (!stored) {
      set({ status: "signedOut" });
      return;
    }
    set({ session: stored });
    try {
      await get().refresh();
    } catch {
      // refresh() already moved state to signedOut
    }
  },

  signIn: async (email, password) => {
    set({ error: null });
    try {
      const session = await requestTokenPair("/auth/login", { email, password });
      await persistSession(session);
      set({ status: "signedIn", session });
    } catch (err) {
      const message =
        err instanceof AuthError && err.status === 401
          ? "Incorrect email or password."
          : "Couldn't sign in. Check your connection and try again.";
      set({ error: message });
      throw err;
    }
  },

  signOut: async () => {
    await clearPersistedSession();
    set({ status: "signedOut", session: null });
  },
}));
