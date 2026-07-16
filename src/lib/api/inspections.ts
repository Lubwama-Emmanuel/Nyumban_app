import { apiGet, apiPost } from "@/lib/api/client";

export type SubmitInspectionRoom = {
  roomId: string;
  condition: string;
  notes: string;
  photoIds: string[];
};

export type SubmitInspectionPayload = {
  propertyId: string;
  propertyVersion: number;
  type: string;
  rooms: SubmitInspectionRoom[];
  completedAt: number;
};

export type SubmitInspectionResponse = {
  id: string;
  created: number;
  updated_at: number;
};

export function submitInspection(
  payload: SubmitInspectionPayload,
  idempotencyKey: string
): Promise<SubmitInspectionResponse> {
  return apiPost<SubmitInspectionResponse>("/inspections", payload, { idempotencyKey });
}

// The server's own record of one submitted inspection — used for
// reconciliation, not for building a new submission (hence the separate
// type from SubmitInspectionPayload, even though the shapes overlap).
export type ServerInspection = {
  id: string;
  propertyId: string;
  type: string;
  rooms: SubmitInspectionRoom[];
  completedAt: number;
  created: number;
  updatedAt: number;
};

type RawServerInspection = {
  id: string;
  propertyId: string;
  type: string;
  rooms: SubmitInspectionRoom[];
  completedAt: number;
  created: number;
  updated_at: number;
};

export async function fetchInspectionsPage(
  agentId: string,
  cursor?: string
): Promise<{ data: ServerInspection[]; nextCursor: string | null }> {
  const res = await apiGet<{ data: RawServerInspection[]; next_cursor: string | null }>(
    "/inspections",
    { agentId, cursor, limit: 50 }
  );
  return {
    data: res.data.map(normalizeServerInspection),
    nextCursor: res.next_cursor,
  };
}

function normalizeServerInspection(r: RawServerInspection): ServerInspection {
  return {
    id: r.id,
    propertyId: r.propertyId,
    type: r.type,
    rooms: r.rooms,
    completedAt: r.completedAt,
    created: r.created,
    updatedAt: r.updated_at,
  };
}

export async function fetchInspectionDetail(id: string): Promise<ServerInspection> {
  const res = await apiGet<RawServerInspection>(`/inspections/${id}`);
  return normalizeServerInspection(res);
}
