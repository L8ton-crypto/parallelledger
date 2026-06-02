import { neon } from "@neondatabase/serverless";

let inited = false;
const sql = neon(process.env.DATABASE_URL || "");

export async function ensureDb() {
  if (inited) return sql;
  await sql`
    CREATE TABLE IF NOT EXISTS pl_runs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      subagent_count INT NOT NULL,
      tool_call_count INT NOT NULL,
      file_write_count INT NOT NULL,
      duration_ms BIGINT NOT NULL,
      payload JSONB NOT NULL
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS pl_runs_created_at_idx ON pl_runs (created_at DESC)`;
  inited = true;
  return sql;
}

export { sql };
