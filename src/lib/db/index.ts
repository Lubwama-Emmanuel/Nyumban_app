import * as SQLite from "expo-sqlite";

const DB_NAME = "nyumban.db";

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

// Lazily opens (and migrates) the database once per app run; every caller
// awaits the same promise instead of racing separate open/create calls.
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = openDatabase();
  }
  return dbPromise;
}

async function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);

  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    -- Local cache of GET /properties and GET /properties/:id, normalized
    -- out of the API's snake_case into a flat table. rooms_json is only
    -- populated once the detail endpoint has been fetched for that property.
    CREATE TABLE IF NOT EXISTS properties (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT,
      unit_count INTEGER,
      region TEXT NOT NULL,
      status TEXT NOT NULL,
      last_inspected_at TEXT,
      version INTEGER NOT NULL,
      rooms_json TEXT,
      fetched_at INTEGER NOT NULL
    );

    -- Outbox of inspections. id is a locally-generated id used before sync;
    -- server_id is filled in once POST /inspections succeeds. idempotency_key
    -- is generated once per inspection and reused across every sync retry.
    CREATE TABLE IF NOT EXISTS inspections (
      id TEXT PRIMARY KEY,
      server_id TEXT,
      property_id TEXT NOT NULL,
      property_version INTEGER NOT NULL,
      type TEXT NOT NULL DEFAULT 'routine',
      rooms_json TEXT NOT NULL,
      completed_at INTEGER,
      status TEXT NOT NULL DEFAULT 'draft',
      idempotency_key TEXT NOT NULL,
      error_message TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    -- Outbox of captured photos, uploaded before the inspection that
    -- references them (server rejects an inspection with an unknown photoId).
    CREATE TABLE IF NOT EXISTS photos (
      id TEXT PRIMARY KEY,
      inspection_id TEXT NOT NULL,
      room_id TEXT NOT NULL,
      local_uri TEXT NOT NULL,
      server_id TEXT,
      status TEXT NOT NULL DEFAULT 'queued',
      created_at INTEGER NOT NULL
    );

    -- Read-only local mirror of GET /inspections?agentId= (the server's
    -- confirmed submission history) — separate from the local "inspections"
    -- outbox above, which tracks work-in-progress toward eventually
    -- appearing here. Lets the "All inspections" history view work offline,
    -- the same cache-then-render pattern as the properties table.
    CREATE TABLE IF NOT EXISTS server_inspections (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      type TEXT NOT NULL,
      rooms_json TEXT NOT NULL,
      completed_at INTEGER NOT NULL,
      created INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      fetched_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_inspections_status ON inspections(status);
    CREATE INDEX IF NOT EXISTS idx_photos_inspection ON photos(inspection_id);
    CREATE INDEX IF NOT EXISTS idx_server_inspections_completed ON server_inspections(completed_at DESC);
  `);

  return db;
}
