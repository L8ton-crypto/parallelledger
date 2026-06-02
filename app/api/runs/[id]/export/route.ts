import { NextRequest, NextResponse } from "next/server";
import { ensureDb, sql } from "@/lib/db";
import { exportMarkdown } from "@/lib/parser";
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
  if (rows.length === 0) return new NextResponse("not found", { status: 404 });
  const payload = rows[0].payload;
  const owner = (payload as unknown as { ownerId?: string }).ownerId;
  if (owner && ownerId && owner !== ownerId) {
    return new NextResponse("forbidden", { status: 403 });
  }
  const md = exportMarkdown(payload);
  return new NextResponse(md, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="parallelledger-${id}.md"`,
    },
  });
}
