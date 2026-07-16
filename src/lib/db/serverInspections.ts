import { getDb } from "@/lib/db";
import type { ServerInspection } from "@/lib/api/inspections";

type ServerInspectionRow = {
  id: string;
  property_id: string;
  type: string;
  rooms_json: string;
  completed_at: number;
  created: number;
  updated_at: number;
};

function rowToServerInspection(row: ServerInspectionRow): ServerInspection {
  return {
    id: row.id,
    propertyId: row.property_id,
    type: row.type,
    rooms: JSON.parse(row.rooms_json),
    completedAt: row.completed_at,
    created: row.created,
    updatedAt: row.updated_at,
  };
}

export async function upsertServerInspections(inspections: ServerInspection[]): Promise<void> {
  const db = await getDb();
  const fetchedAt = Date.now();
  await db.withTransactionAsync(async () => {
    for (const i of inspections) {
      await db.runAsync(
        `INSERT INTO server_inspections (id, property_id, type, rooms_json, completed_at, created, updated_at, fetched_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           property_id = excluded.property_id,
           type = excluded.type,
           rooms_json = excluded.rooms_json,
           completed_at = excluded.completed_at,
           created = excluded.created,
           updated_at = excluded.updated_at,
           fetched_at = excluded.fetched_at`,
        [
          i.id,
          i.propertyId,
          i.type,
          JSON.stringify(i.rooms),
          i.completedAt,
          i.created,
          i.updatedAt,
          fetchedAt,
        ]
      );
    }
  });
}

export async function getCachedServerInspections(): Promise<ServerInspection[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ServerInspectionRow>(
    "SELECT * FROM server_inspections ORDER BY completed_at DESC"
  );
  return rows.map(rowToServerInspection);
}

export async function getCachedServerInspection(id: string): Promise<ServerInspection | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<ServerInspectionRow>(
    "SELECT * FROM server_inspections WHERE id = ?",
    [id]
  );
  return row ? rowToServerInspection(row) : null;
}
