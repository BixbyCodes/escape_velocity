export type Row = Record<string, unknown>;
export type Query = (sql: string, params?: unknown[]) => Promise<Row[]>;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS meetings (
    id text PRIMARY KEY,
    owner_hash text NOT NULL,
    title text NOT NULL,
    created_at bigint NOT NULL,
    consent_at bigint NOT NULL,
    ended_at bigint,
    share_id text UNIQUE,
    speaker_names text NOT NULL DEFAULT '{}',
    notes text,
    notes_text text
  )`,
  `CREATE INDEX IF NOT EXISTS meetings_owner ON meetings (owner_hash, created_at)`,
  `CREATE TABLE IF NOT EXISTS segments (
    meeting_id text NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    id text NOT NULL,
    source text NOT NULL,
    speaker_key text NOT NULL,
    start_ms integer NOT NULL,
    end_ms integer NOT NULL,
    body text NOT NULL,
    PRIMARY KEY (meeting_id, id)
  )`,
  `ALTER TABLE meetings ADD COLUMN IF NOT EXISTS draft text`,
  `ALTER TABLE meetings ADD COLUMN IF NOT EXISTS draft_version integer NOT NULL DEFAULT 0`,
  `ALTER TABLE meetings ADD COLUMN IF NOT EXISTS highlights text NOT NULL DEFAULT '[]'`,
  `ALTER TABLE meetings ADD COLUMN IF NOT EXISTS compacted_at bigint`,
  `ALTER TABLE meetings ADD COLUMN IF NOT EXISTS allow_help boolean NOT NULL DEFAULT false`,
  `ALTER TABLE meetings ADD COLUMN IF NOT EXISTS allow_clips boolean NOT NULL DEFAULT false`,
  `CREATE TABLE IF NOT EXISTS clips (
    id text PRIMARY KEY,
    meeting_id text NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    start_ms integer NOT NULL,
    end_ms integer NOT NULL,
    body text NOT NULL,
    audio text NOT NULL,
    created_at bigint NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS clips_meeting ON clips (meeting_id)`,
  `CREATE TABLE IF NOT EXISTS growth (
    id text PRIMARY KEY,
    owner_hash text NOT NULL,
    kind text NOT NULL,
    body text NOT NULL,
    quote text,
    meeting_id text REFERENCES meetings(id) ON DELETE CASCADE,
    segment_id text,
    created_at bigint NOT NULL,
    focus boolean NOT NULL DEFAULT false,
    checkins text NOT NULL DEFAULT '[]'
  )`,
  `CREATE INDEX IF NOT EXISTS growth_owner ON growth (owner_hash, created_at)`,
  `CREATE TABLE IF NOT EXISTS owners (owner_hash text PRIMARY KEY, retention_days integer NOT NULL)`,
];

async function connect(): Promise<Query> {
  let query: Query;
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    const sql = postgres(url, { max: 5, prepare: false });
    query = async (text, params = []) => [...(await sql.unsafe(text, params as never[]))] as Row[];
  } else {
    if (process.env.VERCEL) throw new Error("DATABASE_URL must be set on the deployed site");
    const { PGlite } = await import("@electric-sql/pglite");
    const dir = process.env.PGLITE_DIR ?? ".data/db";
    if (!dir.startsWith("memory://")) (await import("node:fs")).mkdirSync(dir, { recursive: true });
    const db = new PGlite(dir);
    query = async (text, params = []) => (await db.query<Row>(text, params)).rows;
  }
  for (const statement of SCHEMA) await query(statement);
  return query;
}

// One connection per server process, also across dev-mode reloads.
const globalDb = globalThis as unknown as { __vinxaDb?: Promise<Query> };

export function db(): Promise<Query> {
  globalDb.__vinxaDb ??= connect().catch((error) => {
    globalDb.__vinxaDb = undefined;
    throw error;
  });
  return globalDb.__vinxaDb;
}
