import { NextResponse } from "next/server";
import { ensureDb, sql } from "@/lib/db";

export const runtime = "edge";

export async function GET() {
  try {
    await ensureDb();
    const rows = (await sql`SELECT count(*)::int AS n FROM pl_runs`) as unknown as Array<{ n: number }>;
    return NextResponse.json({ ok: true, runs: rows[0]?.n ?? 0 });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "db error" }, { status: 500 });
  }
}
