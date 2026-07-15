import { apiGet } from "@/lib/api/client";

export type Region = "central" | "eastern" | "western" | "northern";
export type PropertyStatus = "active" | "inactive" | "under_renovation";

export type Property = {
  id: string;
  name: string;
  address: string | null;
  unitCount: number | null;
  region: Region;
  status: PropertyStatus;
  lastInspectedAt: string | null;
  version: number;
};

export type Room = { id: string; label: string; floor: number };

export type PropertyDetail = Property & { rooms: Room[] };

type RawProperty = {
  id: string;
  name: string;
  address: string | null;
  unit_count: number | null;
  region: string;
  last_inspected_at: string | null;
  status: string;
  version: number;
};

export type RawPropertyDetail = RawProperty & { rooms: Room[] };

function normalize(raw: RawProperty): Property {
  return {
    id: raw.id,
    name: raw.name,
    address: raw.address,
    unitCount: raw.unit_count,
    region: raw.region as Region,
    status: raw.status as PropertyStatus,
    lastInspectedAt: raw.last_inspected_at,
    version: raw.version,
  };
}

// Exported so the sync engine can normalize the current-property-record
// body a 409 on POST /inspections returns — same shape as this endpoint.
export function normalizePropertyDetail(raw: RawPropertyDetail): PropertyDetail {
  return { ...normalize(raw), rooms: raw.rooms };
}

export type PropertyQuery = {
  cursor?: string;
  limit?: number;
  q?: string;
  region?: string;
  status?: string;
};

export async function fetchProperties(
  query: PropertyQuery = {}
): Promise<{ data: Property[]; nextCursor: string | null }> {
  const res = await apiGet<{ data: RawProperty[]; next_cursor: string | null }>(
    "/properties",
    query
  );
  return { data: res.data.map(normalize), nextCursor: res.next_cursor };
}

export async function fetchPropertyDetail(id: string): Promise<PropertyDetail> {
  const raw = await apiGet<RawPropertyDetail>(`/properties/${id}`);
  return normalizePropertyDetail(raw);
}
