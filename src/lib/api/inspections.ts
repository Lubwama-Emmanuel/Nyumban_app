import { apiPost } from "@/lib/api/client";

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
