import { NextRequest, NextResponse } from "next/server";
import { ensureDb, sql } from "@/lib/db";
import { cookies } from "next/headers";
import type { ParsedRun } from "@/lib/types";

export const runtime = "edge";

interface Row { id: string; payload: ParsedRun }

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cookieStore = await cookies();
  const ownerId = cookieStore.get("pl_owner")?.value;
  await ensureDb();
  const rows = (await sql`SELECT id, payload FROM pl_runs WHERE id = ${id} LIMIT 1`) as unknown as Row[];
  if (rows.length === 0) return NextResponse.json({ error: "not found" }, { status: 404 });
  const payload = rows[0].payload;
  const owner = (payload as unknown as { ownerId?: string }).ownerId;
  if (owner && ownerId && owner !== ownerId) {
    return NextResponse.json({ error: "not authorised" }, { status: 403 });
  }
  return NextResponse.json(payload);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cookieStore = await cookies();
  const ownerId = cookieStore.get("pl_owner")?.value;
  if (!ownerId) return NextResponse.json({ error: "no session" }, { status: 401 });
  await ensureDb();
  await sql`DELETE FROM pl_runs WHERE id = ${id} AND payload->>'ownerId' = ${ownerId}`;
  return NextResponse.json({ ok: true });
}
