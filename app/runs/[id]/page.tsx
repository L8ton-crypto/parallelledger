import Timeline from "@/components/Timeline";
import { ensureDb, sql } from "@/lib/db";
import { cookies } from "next/headers";
import type { ParsedRun } from "@/lib/types";
import { notFound } from "next/navigation";

export const runtime = "edge";

interface RowShape {
  id: string;
  title: string;
  created_at: string;
  subagent_count: number;
  tool_call_count: number;
  file_write_count: number;
  duration_ms: number;
  payload: ParsedRun;
}

async function loadRun(id: string, ownerId: string | undefined): Promise<ParsedRun | null> {
  await ensureDb();
  if (!ownerId) {
    const rows = (await sql`SELECT * FROM pl_runs WHERE id = ${id} LIMIT 1`) as unknown as RowShape[];
    if (rows.length === 0) return null;
    return rows[0].payload;
  }
  const rows = (await sql`
    SELECT * FROM pl_runs WHERE id = ${id} AND (payload->>'ownerId' = ${ownerId} OR payload->>'ownerId' IS NULL) LIMIT 1
  `) as unknown as RowShape[];
  if (rows.length === 0) return null;
  return rows[0].payload;
}

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cookieStore = await cookies();
  const ownerId = cookieStore.get("pl_owner")?.value;
  const run = await loadRun(id, ownerId);
  if (!run) notFound();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-100">{run.title}</h1>
          <p className="text-neutral-500 text-sm mt-1">
            {run.subagentCount} subagents - {run.toolCallCount} tool calls - {run.fileWriteCount} file writes - {(run.durationMs / 1000).toFixed(1)}s
          </p>
        </div>
        <div className="flex gap-2 text-sm">
          <a href={`/api/runs/${run.id}/export`} className="rounded border border-neutral-700 hover:border-neutral-500 px-3 py-1.5 text-neutral-300">
            Export markdown
          </a>
          <a href={`/api/runs/${run.id}`} className="rounded border border-neutral-700 hover:border-neutral-500 px-3 py-1.5 text-neutral-300">
            Raw JSON
          </a>
        </div>
      </div>
      <Timeline run={run} />
    </div>
  );
}
