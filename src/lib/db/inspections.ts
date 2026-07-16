import { getDb } from "@/lib/db";
import type { PropertyDetail } from "@/lib/api/properties";

export type InspectionStatus =
  "draft" | "pending_sync" | "syncing" | "synced" | "conflict" | "failed";

export type InspectionRoom = {
  roomId: string;
  label: string;
  floor: number;
  condition: string;
  notes: string;
};

export type Inspection = {
  id: string;
  serverId: string | null;
  propertyId: string;
  propertyVersion: number;
  type: string;
  rooms: InspectionRoom[];
  completedAt: number | null;
  status: InspectionStatus;
  idempotencyKey: string;
  errorMessage: string | null;
  createdAt: number;
  updatedAt: number;
};

type InspectionRow = {
  id: string;
  server_id: string | null;
  property_id: string;
  property_version: number;
  type: string;
  rooms_json: string;
  completed_at: number | null;
  status: InspectionStatus;
  idempotency_key: string;
  error_message: string | null;
  created_at: number;
  updated_at: number;
};

function rowToInspection(row: InspectionRow): Inspection {
  return {
    id: row.id,
    serverId: row.server_id,
    propertyId: row.property_id,
    propertyVersion: row.property_version,
    type: row.type,
    rooms: JSON.parse(row.rooms_json),
    completedAt: row.completed_at,
    status: row.status,
    idempotencyKey: row.idempotency_key,
    errorMessage: row.error_message,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Not cryptographically strong these ids only ever need to be unique on
// this device (local primary key, and an idempotency key scoped to this
// candidate's assessment key), so Date.now()+random is enough and avoids
// pulling in a uuid dependency.
function generateId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

// Reuses an in-progress draft for this property if one already exists,
// rather than spawning a second, orphaned draft every time "Start
// inspection" is tapped. A completed inspection (pending_sync and beyond)
// doesn't count— a later, genuinely new inspection of the same property
// should still get its own fresh draft.
export async function findOrCreateDraftInspection(
  property: PropertyDetail,
): Promise<string> {
  const db = await getDb();
  const existing = await db.getFirstAsync<InspectionRow>(
    "SELECT * FROM inspections WHERE property_id = ? AND status = 'draft' ORDER BY created_at DESC LIMIT 1",
    [property.id],
  );
  if (existing) {
    return existing.id;
  }
  return createDraftInspection(property);
}

async function createDraftInspection(
  property: PropertyDetail,
): Promise<string> {
  const db = await getDb();
  const id = generateId("local_insp");
  const idempotencyKey = generateId("idem");
  const now = Date.now();
  const rooms: InspectionRoom[] = property.rooms.map((r) => ({
    roomId: r.id,
    label: r.label,
    floor: r.floor,
    condition: "",
    notes: "",
  }));

  await db.runAsync(
    `INSERT INTO inspections
      (id, server_id, property_id, property_version, type, rooms_json, completed_at, status, idempotency_key, error_message, created_at, updated_at)
     VALUES (?, NULL, ?, ?, 'routine', ?, NULL, 'draft', ?, NULL, ?, ?)`,
    [
      id,
      property.id,
      property.version,
      JSON.stringify(rooms),
      idempotencyKey,
      now,
      now,
    ],
  );

  return id;
}

export async function getInspection(id: string): Promise<Inspection | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<InspectionRow>(
    "SELECT * FROM inspections WHERE id = ?",
    [id],
  );
  return row ? rowToInspection(row) : null;
}

export async function updateInspectionRooms(
  id: string,
  rooms: InspectionRoom[],
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    "UPDATE inspections SET rooms_json = ?, updated_at = ? WHERE id = ?",
    [JSON.stringify(rooms), Date.now(), id],
  );
}

export async function completeInspection(id: string): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.runAsync(
    "UPDATE inspections SET status = 'pending_sync', completed_at = ?, updated_at = ? WHERE id = ?",
    [Math.floor(now / 1000), now, id],
  );
}

export async function getInspectionsByStatus(
  status: InspectionStatus,
): Promise<Inspection[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<InspectionRow>(
    "SELECT * FROM inspections WHERE status = ? ORDER BY created_at ASC",
    [status],
  );
  return rows.map(rowToInspection);
}

export async function updateInspectionSyncState(
  id: string,
  fields: {
    status?: InspectionStatus;
    serverId?: string | null;
    errorMessage?: string | null;
    propertyVersion?: number;
  },
): Promise<void> {
  const db = await getDb();
  const sets: string[] = ["updated_at = ?"];
  const args: (string | number | null)[] = [Date.now()];

  if (fields.status !== undefined) {
    sets.push("status = ?");
    args.push(fields.status);
  }
  if (fields.serverId !== undefined) {
    sets.push("server_id = ?");
    args.push(fields.serverId);
  }
  if (fields.errorMessage !== undefined) {
    sets.push("error_message = ?");
    args.push(fields.errorMessage);
  }
  if (fields.propertyVersion !== undefined) {
    sets.push("property_version = ?");
    args.push(fields.propertyVersion);
  }

  args.push(id);
  await db.runAsync(
    `UPDATE inspections SET ${sets.join(", ")} WHERE id = ?`,
    args,
  );
}
