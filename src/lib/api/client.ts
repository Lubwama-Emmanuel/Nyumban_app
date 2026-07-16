import { useSessionStore } from "@/lib/auth/session";
import { API_BASE_URL, ASSESSMENT_KEY } from "@/lib/api/config";

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown,
    // Only ever set for a 429 — lets a caller that does its own retry loop
    // (photo uploads, since they bypass apiRequest's built-in Retry-After
    // handling entirely) still respect it instead of falling back to a
    // generic fixed backoff.
    public retryAfterSeconds?: number,
  ) {
    super(`API error ${status}`);
  }
}

const MAX_RETRIES = 3;
// Refresh a little before the access token's real 15-minute expiry so an
// in-flight request doesn't get a token that dies mid-call.
const EXPIRY_BUFFER_MS = 30_000;

// Concurrent callers share one in-flight refresh instead of each racing
// /auth/refresh, reusing an already rotated refresh token kills the whole
// session server-side, so this must never fire twice at once.
let refreshPromise: Promise<string> | null = null;

// Exported so photo uploads (which bypass apiRequest entirely — see
// api/photos.ts) still get a fresh, correctly-refreshed token through the
// same single-flight-locked path as every other endpoint.
export async function getValidAccessToken(): Promise<string> {
  const { session, refresh } = useSessionStore.getState();
  if (!session) {
    throw new ApiError(401, { error: "Not signed in" });
  }

  const stillValid =
    session.accessTokenExpiresAt - Date.now() > EXPIRY_BUFFER_MS;
  if (stillValid) {
    return session.accessToken;
  }

  if (!refreshPromise) {
    refreshPromise = refresh()
      .then((s) => s.accessToken)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | undefined>,
) {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return `${API_BASE_URL}${path}${qs ? `?${qs}` : ""}`;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function backoffMs(attempt: number) {
  return 300 * 2 ** attempt;
}

type RequestOptions = {
  method?: "GET" | "POST";
  query?: Record<string, string | number | undefined>;
  json?: unknown;
  idempotencyKey?: string;
};

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = "GET", query, json, idempotencyKey } = options;
  const url = buildUrl(path, query);

  // A 500 can mean the write already happened server-side before the
  // response was lost, so only auto-retry it for safe methods (GET) or
  // when the caller gave us an Idempotency-Key to de-duplicate a POST.
  const canRetryOn500 = method === "GET" || Boolean(idempotencyKey);

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const accessToken = await getValidAccessToken();

    const headers: Record<string, string> = {
      "X-Assessment-Key": ASSESSMENT_KEY!,
      Authorization: `Bearer ${accessToken}`,
    };
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
    if (json !== undefined) headers["Content-Type"] = "application/json";

    const res = await fetch(url, {
      method,
      headers,
      body: json !== undefined ? JSON.stringify(json) : undefined,
    });

    if (res.ok) {
      if (res.status === 204) return undefined as T;
      return (await res.json()) as T;
    }

    if (res.status === 429) {
      const retryAfterSeconds = Number(res.headers.get("Retry-After") ?? "1");
      await sleep(retryAfterSeconds * 1000);
      continue;
    }

    if (res.status === 500 && canRetryOn500 && attempt < MAX_RETRIES) {
      await sleep(backoffMs(attempt));
      continue;
    }

    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body);
  }

  throw new ApiError(500, { error: "Exceeded retry attempts" });
}

export function apiGet<T>(
  path: string,
  query?: RequestOptions["query"],
): Promise<T> {
  return apiRequest<T>(path, { method: "GET", query });
}

export function apiPost<T>(
  path: string,
  json: unknown,
  options: { idempotencyKey?: string } = {},
): Promise<T> {
  return apiRequest<T>(path, {
    method: "POST",
    json,
    idempotencyKey: options.idempotencyKey,
  });
}
