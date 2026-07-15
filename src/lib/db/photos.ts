import { getDb } from "@/lib/db";

export type PhotoStatus = "queued" | "uploading" | "uploaded" | "failed";

export type Photo = {
  id: string;
  inspectionId: string;
  roomId: string;
  localUri: string;
  serverId: string | null;
  status: PhotoStatus;
  createdAt: number;
};

type PhotoRow = {
  id: string;
  inspection_id: string;
  room_id: string;
  local_uri: string;
  server_id: string | null;
  status: PhotoStatus;
  created_at: number;
};

function rowToPhoto(row: PhotoRow): Photo {
  return {
    id: row.id,
    inspectionId: row.inspection_id,
    roomId: row.room_id,
    localUri: row.local_uri,
    serverId: row.server_id,
    status: row.status,
    createdAt: row.created_at,
  };
}

function generateId() {
  return `local_pht_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export async function addPhoto(
  inspectionId: string,
  roomId: string,
  localUri: string
): Promise<Photo> {
  const db = await getDb();
  const id = generateId();
  const createdAt = Date.now();
  await db.runAsync(
    `INSERT INTO photos (id, inspection_id, room_id, local_uri, server_id, status, created_at)
     VALUES (?, ?, ?, ?, NULL, 'queued', ?)`,
    [id, inspectionId, roomId, localUri, createdAt]
  );
  return { id, inspectionId, roomId, localUri, serverId: null, status: "queued", createdAt };
}

export async function getPhotosForInspection(inspectionId: string): Promise<Photo[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<PhotoRow>(
    "SELECT * FROM photos WHERE inspection_id = ? ORDER BY created_at ASC",
    [inspectionId]
  );
  return rows.map(rowToPhoto);
}

export async function deletePhoto(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM photos WHERE id = ?", [id]);
}

export async function markPhotoUploaded(id: string, serverId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync("UPDATE photos SET status = 'uploaded', server_id = ? WHERE id = ?", [
    serverId,
    id,
  ]);
}

export async function markPhotoStatus(id: string, status: PhotoStatus): Promise<void> {
  const db = await getDb();
  await db.runAsync("UPDATE photos SET status = ? WHERE id = ?", [status, id]);
}
