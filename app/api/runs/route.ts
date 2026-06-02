import { NextRequest, NextResponse } from "next/server";
import { ensureDb, sql } from "@/lib/db";
import { parseTranscript } from "@/lib/parser";
import { cookies } from "next/headers";
import { randomUUID } from "crypto";

export const runtime = "edge";

function newOwnerId(): string {
  try {
    return randomUUID();
  } catch {
    return `o-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
  }
}

function shortId(): string {
  const a = Math.random().toString(36).slice(2, 8);
  const b = Date.now().toString(36).slice(-4);
  return `r-${a}${b}`;
}

export async function POST(req: NextRequest) {
  let body: { raw?: string; title?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }
  if (!body.raw || typeof body.raw !== "string") {
    return NextResponse.json({ error: "raw transcript required" }, { status: 400 });
  }
  if (body.raw.length > 8 * 1024 * 1024) {
    return NextResponse.json({ error: "transcript too large (8MB max)" }, { status: 413 });
  }
  const cookieStore = await cookies();
  let ownerId = cookieStore.get("pl_owner")?.value;
  let setCookie = false;
  if (!ownerId) {
    ownerId = newOwnerId();
    setCookie = true;
  }

  let run;
  try {
    run = parseTranscript(body.raw, body.title);
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "parse failed" }, { status: 400 });
  }
  if (run.nodes.length === 0) {
    return NextResponse.json({ error: "no parseable events in transcript" }, { status: 400 });
  }
  run.id = shortId();
  (run as unknown as { ownerId: string }).ownerId = ownerId;

  await ensureDb();
  await sql`
    INSERT INTO pl_runs (id, title, created_at, subagent_count, tool_call_count, file_write_count, duration_ms, payload)
    VALUES (${run.id}, ${run.title}, now(), ${run.subagentCount}, ${run.toolCallCount}, ${run.fileWriteCount}, ${run.durationMs}, ${JSON.stringify(run)}::jsonb)
  `;

  const res = NextResponse.json({ id: run.id });
  if (setCookie) {
    res.cookies.set("pl_owner", ownerId, {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
  }
  return res;
}

interface ListRow { id: string; title: string; created_at: string; subagent_count: number; tool_call_count: number; file_write_count: number; duration_ms: number }

export async function GET() {
  const cookieStore = await cookies();
  const ownerId = cookieStore.get("pl_owner")?.value;
  if (!ownerId) return NextResponse.json({ runs: [] });
  await ensureDb();
  const rows = (await sql`
    SELECT id, title, created_at, subagent_count, tool_call_count, file_write_count, duration_ms
    FROM pl_runs
    WHERE payload->>'ownerId' = ${ownerId}
    ORDER BY created_at DESC
    LIMIT 50
  `) as unknown as ListRow[];
  return NextResponse.json({ runs: rows });
}
