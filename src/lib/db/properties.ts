import { getDb } from "@/lib/db";
import type { Property, PropertyDetail } from "@/lib/api/properties";

type PropertyRow = {
  id: string;
  name: string;
  address: string | null;
  unit_count: number | null;
  region: string;
  status: string;
  last_inspected_at: string | null;
  version: number;
  rooms_json: string | null;
};

function rowToProperty(row: PropertyRow): Property {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    unitCount: row.unit_count,
    region: row.region as Property["region"],
    status: row.status as Property["status"],
    lastInspectedAt: row.last_inspected_at,
    version: row.version,
  };
}

export async function upsertProperties(properties: Property[]): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const p of properties) {
      await db.runAsync(
        `INSERT INTO properties (id, name, address, unit_count, region, status, last_inspected_at, version, fetched_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           address = excluded.address,
           unit_count = excluded.unit_count,
           region = excluded.region,
           status = excluded.status,
           last_inspected_at = excluded.last_inspected_at,
           version = excluded.version,
           fetched_at = excluded.fetched_at`,
        [
          p.id,
          p.name,
          p.address,
          p.unitCount,
          p.region,
          p.status,
          p.lastInspectedAt,
          p.version,
          Date.now(),
        ]
      );
    }
  });
}

export async function upsertPropertyDetail(detail: PropertyDetail): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO properties (id, name, address, unit_count, region, status, last_inspected_at, version, rooms_json, fetched_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       address = excluded.address,
       unit_count = excluded.unit_count,
       region = excluded.region,
       status = excluded.status,
       last_inspected_at = excluded.last_inspected_at,
       version = excluded.version,
       rooms_json = excluded.rooms_json,
       fetched_at = excluded.fetched_at`,
    [
      detail.id,
      detail.name,
      detail.address,
      detail.unitCount,
      detail.region,
      detail.status,
      detail.lastInspectedAt,
      detail.version,
      JSON.stringify(detail.rooms),
      Date.now(),
    ]
  );
}

export type PropertyFilters = { q?: string; region?: string; status?: string };

export async function getCachedProperties(filters: PropertyFilters = {}): Promise<Property[]> {
  const db = await getDb();
  const conditions: string[] = [];
  const args: string[] = [];

  if (filters.q) {
    conditions.push("(name LIKE ? OR address LIKE ?)");
    args.push(`%${filters.q}%`, `%${filters.q}%`);
  }
  if (filters.region) {
    conditions.push("region = ?");
    args.push(filters.region);
  }
  if (filters.status) {
    conditions.push("status = ?");
    args.push(filters.status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = await db.getAllAsync<PropertyRow>(
    `SELECT * FROM properties ${where} ORDER BY name ASC`,
    args
  );
  return rows.map(rowToProperty);
}

export async function getCachedPropertyDetail(id: string): Promise<PropertyDetail | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<PropertyRow>("SELECT * FROM properties WHERE id = ?", [id]);
  if (!row) return null;
  return {
    ...rowToProperty(row),
    rooms: row.rooms_json ? JSON.parse(row.rooms_json) : [],
  };
}
