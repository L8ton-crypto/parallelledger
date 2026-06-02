export type NodeType =
  | "message"
  | "tool_use"
  | "tool_result"
  | "file_write"
  | "file_read"
  | "bash"
  | "fork"
  | "join"
  | "error";

export interface RunNode {
  id: string;
  subagentId: number;
  parentSubagentId: number | null;
  order: number;
  type: NodeType;
  toolName?: string;
  filePath?: string;
  prompt?: string;
  response?: string;
  diff?: string;
  startedAtMs: number;
  durationMs: number;
  title?: string;
  status?: "ok" | "error";
}

export interface Subagent {
  id: number;
  name: string;
  parentId: number | null;
  startedAtMs: number;
  endedAtMs: number;
  role?: string;
}

export interface ParsedRun {
  id: string;
  title: string;
  createdAt: string;
  durationMs: number;
  subagents: Subagent[];
  nodes: RunNode[];
  subagentCount: number;
  toolCallCount: number;
  fileWriteCount: number;
}
