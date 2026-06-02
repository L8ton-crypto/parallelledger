import type { ParsedRun, RunNode, Subagent, NodeType } from "./types";

interface ToolUseEntry {
  type: "tool_use";
  id: string;
  name: string;
  input: Record<string, unknown>;
}

interface ToolResultEntry {
  type: "tool_result";
  tool_use_id: string;
  content: string | Array<{ type: string; text?: string }>;
  is_error?: boolean;
}

interface TranscriptEntry {
  type: "user" | "assistant" | "system";
  message?: {
    role?: string;
    content?: string | Array<Record<string, unknown>>;
    id?: string;
  };
  session_id?: string;
  parent_session_id?: string;
  ts?: number;
  timestamp?: string;
}

function tsToMs(entry: TranscriptEntry, fallback: number): number {
  if (typeof entry.ts === "number") return entry.ts;
  if (typeof entry.timestamp === "string") {
    const t = Date.parse(entry.timestamp);
    if (!isNaN(t)) return t;
  }
  return fallback;
}

function contentToText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) {
          return String((part as { text: string }).text);
        }
        return "";
      })
      .join("\n");
  }
  return "";
}

function toolKindFromName(name: string): NodeType {
  const n = name.toLowerCase();
  if (n === "bash" || n === "execute_bash" || n === "run") return "bash";
  if (n === "write" || n === "edit" || n === "replace" || n === "notebookedit") return "file_write";
  if (n === "read" || n === "grep" || n === "glob" || n === "list") return "file_read";
  if (n === "task" || n === "spawn" || n === "subagent") return "fork";
  return "tool_use";
}

function filePathFromInput(input: Record<string, unknown> | undefined): string | undefined {
  if (!input) return undefined;
  for (const key of ["file_path", "filepath", "path", "filename", "notebook_path"]) {
    const v = input[key];
    if (typeof v === "string" && v.length > 0) return v;
  }
  return undefined;
}

function summariseInput(name: string, input: Record<string, unknown> | undefined): string {
  if (!input) return name;
  const n = name.toLowerCase();
  if (n === "bash") return String(input.command ?? "").slice(0, 240);
  const p = filePathFromInput(input);
  if (p) return p;
  try {
    return JSON.stringify(input).slice(0, 240);
  } catch {
    return name;
  }
}

// Parses Claude Code style JSONL transcripts. Tolerant of partial / unknown shapes.
// Subagent lanes are inferred from `Task` tool-use spawns: each Task call creates a child lane.
export function parseTranscript(raw: string, title?: string): ParsedRun {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  const entries: TranscriptEntry[] = [];
  for (const line of lines) {
    try {
      const parsed = JSON.parse(line);
      if (Array.isArray(parsed)) {
        for (const p of parsed) entries.push(p as TranscriptEntry);
      } else {
        entries.push(parsed as TranscriptEntry);
      }
    } catch {
      // skip malformed lines
    }
  }
  // If the input was a single JSON document containing an array
  if (entries.length === 0) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) entries.push(...(parsed as TranscriptEntry[]));
    } catch {
      // ignore
    }
  }

  const subagents: Subagent[] = [{ id: 0, name: "orchestrator", parentId: null, startedAtMs: 0, endedAtMs: 0 }];
  const sessionToLane = new Map<string, number>();
  let nextLane = 1;

  const nodes: RunNode[] = [];
  const pendingTools = new Map<string, { laneId: number; toolName: string; input: Record<string, unknown>; startMs: number; nodeId: string }>();

  let baseTs = 0;
  let order = 0;
  let lastTs = 0;

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const wallMs = tsToMs(e, lastTs || Date.now());
    if (baseTs === 0) baseTs = wallMs;
    lastTs = wallMs;
    const startedAtMs = Math.max(0, wallMs - baseTs);

    // Determine lane: session_id mapping. parent_session_id reflects spawn parent.
    let laneId = 0;
    if (e.session_id) {
      if (!sessionToLane.has(e.session_id)) {
        const parentLane = e.parent_session_id ? sessionToLane.get(e.parent_session_id) ?? 0 : 0;
        sessionToLane.set(e.session_id, nextLane);
        subagents.push({
          id: nextLane,
          name: `subagent-${nextLane}`,
          parentId: parentLane,
          startedAtMs,
          endedAtMs: startedAtMs,
        });
        laneId = nextLane;
        nextLane++;
      } else {
        laneId = sessionToLane.get(e.session_id) ?? 0;
      }
    }

    const content = e.message?.content;
    if (e.type === "user") {
      const text = contentToText(content);
      // Could include tool_result blocks
      if (Array.isArray(content)) {
        for (const part of content) {
          if (part && typeof part === "object" && (part as Record<string, unknown>).type === "tool_result") {
            const tr = part as unknown as ToolResultEntry;
            const pending = pendingTools.get(tr.tool_use_id);
            if (pending) {
              const responseText = contentToText(tr.content);
              const durationMs = Math.max(0, startedAtMs - pending.startMs);
              nodes.push({
                id: `n-${order++}`,
                subagentId: pending.laneId,
                parentSubagentId: subagents[pending.laneId]?.parentId ?? null,
                order: order,
                type: "tool_result",
                toolName: pending.toolName,
                filePath: filePathFromInput(pending.input),
                response: responseText.slice(0, 8000),
                startedAtMs,
                durationMs,
                title: `${pending.toolName} result`,
                status: tr.is_error ? "error" : "ok",
              });
              // backfill duration into matching tool_use
              const tuIdx = nodes.findIndex((n) => n.id === pending.nodeId);
              if (tuIdx !== -1) {
                nodes[tuIdx].durationMs = durationMs;
                nodes[tuIdx].response = responseText.slice(0, 8000);
                if (tr.is_error) nodes[tuIdx].status = "error";
              }
              pendingTools.delete(tr.tool_use_id);
            }
          }
        }
      } else if (text.trim().length > 0) {
        nodes.push({
          id: `n-${order++}`,
          subagentId: laneId,
          parentSubagentId: subagents[laneId]?.parentId ?? null,
          order: order,
          type: "message",
          prompt: text.slice(0, 8000),
          startedAtMs,
          durationMs: 0,
          title: text.slice(0, 80),
        });
      }
    } else if (e.type === "assistant") {
      if (Array.isArray(content)) {
        for (const part of content) {
          if (!part || typeof part !== "object") continue;
          const p = part as Record<string, unknown>;
          if (p.type === "text" && typeof p.text === "string" && p.text.trim().length > 0) {
            nodes.push({
              id: `n-${order++}`,
              subagentId: laneId,
              parentSubagentId: subagents[laneId]?.parentId ?? null,
              order: order,
              type: "message",
              response: p.text.slice(0, 8000),
              startedAtMs,
              durationMs: 0,
              title: p.text.slice(0, 80),
            });
          } else if (p.type === "tool_use") {
            const tu = p as unknown as ToolUseEntry;
            const kind = toolKindFromName(tu.name);
            const fp = filePathFromInput(tu.input);
            // If this is a fork (Task), spin up a new lane
            let childLane: number | undefined;
            if (kind === "fork") {
              childLane = nextLane;
              subagents.push({
                id: childLane,
                name: typeof tu.input?.description === "string" ? String(tu.input.description) : `subagent-${childLane}`,
                parentId: laneId,
                startedAtMs,
                endedAtMs: startedAtMs,
                role: typeof tu.input?.subagent_type === "string" ? String(tu.input.subagent_type) : undefined,
              });
              nextLane++;
            }
            const nodeId = `n-${order++}`;
            nodes.push({
              id: nodeId,
              subagentId: laneId,
              parentSubagentId: subagents[laneId]?.parentId ?? null,
              order: order,
              type: kind,
              toolName: tu.name,
              filePath: fp,
              prompt: summariseInput(tu.name, tu.input),
              startedAtMs,
              durationMs: 0,
              title: kind === "fork" ? `spawn ${tu.input?.subagent_type ?? "subagent"}` : `${tu.name}${fp ? ` ${fp}` : ""}`,
            });
            pendingTools.set(tu.id, {
              laneId: kind === "fork" && childLane !== undefined ? childLane : laneId,
              toolName: tu.name,
              input: tu.input,
              startMs: startedAtMs,
              nodeId,
            });
          }
        }
      }
    }

    // Update lane end times
    if (subagents[laneId]) subagents[laneId].endedAtMs = Math.max(subagents[laneId].endedAtMs, startedAtMs);
  }

  // Compute totals
  const durationMs = nodes.reduce((acc, n) => Math.max(acc, n.startedAtMs + n.durationMs), 0);
  const toolCallCount = nodes.filter((n) => n.type !== "message" && n.type !== "tool_result").length;
  const fileWriteCount = nodes.filter((n) => n.type === "file_write").length;

  return {
    id: `r-${Date.now().toString(36)}`,
    title: title || "Untitled run",
    createdAt: new Date().toISOString(),
    durationMs,
    subagents,
    nodes,
    subagentCount: subagents.length,
    toolCallCount,
    fileWriteCount,
  };
}

export function exportMarkdown(run: ParsedRun): string {
  const lines: string[] = [];
  lines.push(`# ${run.title}`);
  lines.push("");
  lines.push(`Run id: \`${run.id}\``);
  lines.push(`Generated: ${run.createdAt}`);
  lines.push(`Duration: ${(run.durationMs / 1000).toFixed(1)}s`);
  lines.push(`Subagents: ${run.subagentCount}`);
  lines.push(`Tool calls: ${run.toolCallCount}`);
  lines.push(`File writes: ${run.fileWriteCount}`);
  lines.push("");
  lines.push("## Subagents");
  for (const s of run.subagents) {
    lines.push(`- lane ${s.id} (\`${s.name}\`) parent=${s.parentId === null ? "root" : s.parentId} started=${(s.startedAtMs / 1000).toFixed(2)}s`);
  }
  lines.push("");
  lines.push("## Timeline");
  const byLane = new Map<number, RunNode[]>();
  for (const n of run.nodes) {
    if (!byLane.has(n.subagentId)) byLane.set(n.subagentId, []);
    byLane.get(n.subagentId)!.push(n);
  }
  for (const s of run.subagents) {
    const lane = byLane.get(s.id) || [];
    if (lane.length === 0) continue;
    lines.push("");
    lines.push(`### lane ${s.id} - ${s.name}`);
    for (const n of lane) {
      const tag = n.type;
      const tail = n.filePath ? ` ${n.filePath}` : "";
      const stat = n.status === "error" ? " ERROR" : "";
      lines.push(`- [${(n.startedAtMs / 1000).toFixed(2)}s] ${tag}${stat} ${n.toolName ?? ""}${tail} - ${(n.title ?? "").replace(/\n/g, " ").slice(0, 120)}`);
    }
  }
  return lines.join("\n");
}
