"use client";

import { useMemo, useState } from "react";
import type { ParsedRun, RunNode } from "@/lib/types";

const LANE_COLORS = [
  "#a3a3a3",
  "#22d3ee",
  "#a78bfa",
  "#f472b6",
  "#34d399",
  "#fbbf24",
  "#f87171",
  "#60a5fa",
];

function laneColor(id: number) {
  return LANE_COLORS[id % LANE_COLORS.length];
}

function nodeFill(n: RunNode) {
  if (n.status === "error" || n.type === "error") return "#ef4444";
  if (n.type === "file_write") return "#10b981";
  if (n.type === "file_read") return "#60a5fa";
  if (n.type === "bash") return "#fbbf24";
  if (n.type === "fork") return "#a78bfa";
  if (n.type === "join") return "#a78bfa";
  if (n.type === "tool_use") return "#94a3b8";
  if (n.type === "message") return "#737373";
  return "#737373";
}

function nodeShape(n: RunNode): "circle" | "square" | "diamond" {
  if (n.type === "fork" || n.type === "join") return "diamond";
  if (n.type === "file_write") return "square";
  return "circle";
}

type Filter = {
  search: string;
  laneId: number | null;
  showOnly: "all" | "writes" | "tools" | "errors";
};

export default function Timeline({ run }: { run: ParsedRun }) {
  const [selected, setSelected] = useState<RunNode | null>(null);
  const [filter, setFilter] = useState<Filter>({ search: "", laneId: null, showOnly: "all" });

  const laneCount = run.subagents.length;
  const laneWidth = 120;
  const leftPad = 140;
  const rightPad = 40;
  const topPad = 70;
  const bottomPad = 40;
  const pixelsPerSecond = 6;
  const totalSeconds = Math.max(20, Math.ceil(run.durationMs / 1000) + 4);
  const timelineHeight = totalSeconds * pixelsPerSecond;
  const svgWidth = leftPad + laneCount * laneWidth + rightPad;
  const svgHeight = topPad + timelineHeight + bottomPad;

  const filteredNodes = useMemo(() => {
    return run.nodes.filter((n) => {
      if (filter.laneId !== null && n.subagentId !== filter.laneId) return false;
      if (filter.showOnly === "writes" && n.type !== "file_write") return false;
      if (filter.showOnly === "tools" && (n.type === "message" || n.type === "tool_result")) return false;
      if (filter.showOnly === "errors" && n.status !== "error" && n.type !== "error") return false;
      if (filter.search.trim().length > 0) {
        const q = filter.search.toLowerCase();
        const hay = `${n.title ?? ""} ${n.toolName ?? ""} ${n.filePath ?? ""} ${n.prompt ?? ""} ${n.response ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [run.nodes, filter]);

  const laneX = (laneId: number) => leftPad + laneId * laneWidth + laneWidth / 2;
  const timeY = (ms: number) => topPad + (ms / 1000) * pixelsPerSecond;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4">
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/60 overflow-hidden">
        <div className="p-3 border-b border-neutral-800 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-neutral-400">Filter:</span>
          <input
            value={filter.search}
            onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
            placeholder="search file path, tool, text"
            className="bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-neutral-100 w-56"
          />
          <select
            value={filter.showOnly}
            onChange={(e) => setFilter((f) => ({ ...f, showOnly: e.target.value as Filter["showOnly"] }))}
            className="bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-neutral-100"
          >
            <option value="all">all events</option>
            <option value="tools">tool calls only</option>
            <option value="writes">file writes only</option>
            <option value="errors">errors only</option>
          </select>
          <select
            value={filter.laneId === null ? "" : String(filter.laneId)}
            onChange={(e) => setFilter((f) => ({ ...f, laneId: e.target.value === "" ? null : Number(e.target.value) }))}
            className="bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-neutral-100"
          >
            <option value="">all lanes</option>
            {run.subagents.map((s) => (
              <option key={s.id} value={s.id}>lane {s.id} - {s.name}</option>
            ))}
          </select>
          <span className="text-neutral-500 ml-auto">
            {filteredNodes.length} / {run.nodes.length} events
          </span>
        </div>
        <div className="overflow-auto" style={{ maxHeight: "75vh" }}>
          <svg width={svgWidth} height={svgHeight} role="img" aria-label="run timeline">
            {/* lane backgrounds */}
            {run.subagents.map((s) => (
              <g key={`lane-bg-${s.id}`}>
                <rect
                  x={leftPad + s.id * laneWidth}
                  y={topPad}
                  width={laneWidth}
                  height={timelineHeight}
                  fill={s.id % 2 === 0 ? "#0f0f0f" : "#141414"}
                />
              </g>
            ))}
            {/* lane headers */}
            {run.subagents.map((s) => (
              <g key={`lane-h-${s.id}`}>
                <text
                  x={laneX(s.id)}
                  y={24}
                  fill={laneColor(s.id)}
                  fontSize={11}
                  textAnchor="middle"
                  fontFamily="ui-monospace, monospace"
                >
                  lane {s.id}
                </text>
                <text
                  x={laneX(s.id)}
                  y={42}
                  fill="#d4d4d4"
                  fontSize={11}
                  textAnchor="middle"
                >
                  {s.name.slice(0, 16)}
                </text>
                <text
                  x={laneX(s.id)}
                  y={58}
                  fill="#737373"
                  fontSize={10}
                  textAnchor="middle"
                >
                  {s.parentId === null ? "root" : `from ${s.parentId}`}
                </text>
              </g>
            ))}
            {/* time gridlines + labels */}
            {Array.from({ length: Math.ceil(totalSeconds / 10) + 1 }).map((_, i) => {
              const sec = i * 10;
              const y = timeY(sec * 1000);
              return (
                <g key={`grid-${i}`}>
                  <line x1={leftPad} y1={y} x2={svgWidth - rightPad} y2={y} stroke="#1f1f1f" strokeDasharray="2 4" />
                  <text x={leftPad - 8} y={y + 4} fill="#525252" fontSize={10} textAnchor="end" fontFamily="ui-monospace, monospace">{sec}s</text>
                </g>
              );
            })}
            {/* lane vertical lines */}
            {run.subagents.map((s) => (
              <line key={`lane-v-${s.id}`} x1={laneX(s.id)} y1={topPad} x2={laneX(s.id)} y2={topPad + timelineHeight} stroke={laneColor(s.id)} strokeOpacity={0.18} />
            ))}
            {/* fork connectors */}
            {run.subagents
              .filter((s) => s.parentId !== null)
              .map((s) => (
                <line
                  key={`fork-${s.id}`}
                  x1={laneX(s.parentId as number)}
                  y1={timeY(s.startedAtMs)}
                  x2={laneX(s.id)}
                  y2={timeY(s.startedAtMs)}
                  stroke={laneColor(s.id)}
                  strokeOpacity={0.45}
                  strokeWidth={1}
                />
              ))}
            {/* nodes */}
            {filteredNodes.map((n) => {
              const cx = laneX(n.subagentId);
              const cy = timeY(n.startedAtMs);
              const fill = nodeFill(n);
              const shape = nodeShape(n);
              const r = 6;
              const isSelected = selected?.id === n.id;
              return (
                <g key={n.id} onClick={() => setSelected(n)} style={{ cursor: "pointer" }}>
                  {shape === "circle" && (
                    <circle cx={cx} cy={cy} r={r} fill={fill} stroke={isSelected ? "#fafafa" : "#000"} strokeWidth={isSelected ? 2 : 1} />
                  )}
                  {shape === "square" && (
                    <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill={fill} stroke={isSelected ? "#fafafa" : "#000"} strokeWidth={isSelected ? 2 : 1} />
                  )}
                  {shape === "diamond" && (
                    <polygon
                      points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`}
                      fill={fill}
                      stroke={isSelected ? "#fafafa" : "#000"}
                      strokeWidth={isSelected ? 2 : 1}
                    />
                  )}
                  {n.durationMs > 500 && (
                    <line x1={cx} y1={cy} x2={cx} y2={timeY(n.startedAtMs + n.durationMs)} stroke={fill} strokeWidth={2} strokeOpacity={0.4} />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      <NodeDetail node={selected} run={run} />
    </div>
  );
}

function NodeDetail({ node, run }: { node: RunNode | null; run: ParsedRun }) {
  if (!node) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-4 text-sm text-neutral-400">
        <div className="text-neutral-300 mb-2 font-medium">Click a node</div>
        <p className="text-neutral-500">Each node is one tool call, message, or file event in the run. Diamonds are forks and joins. Green squares are file writes. Red is error.</p>
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
          <Stat label="Subagents" value={String(run.subagentCount)} />
          <Stat label="Tool calls" value={String(run.toolCallCount)} />
          <Stat label="File writes" value={String(run.fileWriteCount)} />
          <Stat label="Duration" value={`${(run.durationMs / 1000).toFixed(1)}s`} />
        </div>
        <Legend />
      </div>
    );
  }
  const lane = run.subagents.find((s) => s.id === node.subagentId);
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-4 text-sm">
      <div className="flex items-center justify-between mb-2">
        <span className="text-neutral-300 font-medium">{node.title ?? node.type}</span>
        {node.status === "error" && <span className="text-rose-400 text-xs">ERROR</span>}
      </div>
      <div className="text-xs text-neutral-500 mb-3">
        lane {node.subagentId} ({lane?.name}) - {(node.startedAtMs / 1000).toFixed(2)}s
        {node.durationMs > 0 && ` - ${(node.durationMs / 1000).toFixed(2)}s long`}
      </div>
      {node.toolName && (
        <div className="mb-2"><span className="text-neutral-500">Tool: </span><span className="font-mono text-neutral-200">{node.toolName}</span></div>
      )}
      {node.filePath && (
        <div className="mb-2"><span className="text-neutral-500">File: </span><span className="font-mono text-neutral-200 break-all">{node.filePath}</span></div>
      )}
      {node.prompt && (
        <Block label="Input" body={node.prompt} />
      )}
      {node.response && (
        <Block label="Output" body={node.response} />
      )}
      {node.diff && (
        <Block label="Diff" body={node.diff} mono />
      )}
    </div>
  );
}

function Block({ label, body, mono }: { label: string; body: string; mono?: boolean }) {
  return (
    <div className="mt-3">
      <div className="text-neutral-500 text-xs mb-1">{label}</div>
      <pre className={`whitespace-pre-wrap break-words rounded bg-neutral-950 border border-neutral-800 p-2 text-xs ${mono ? "font-mono" : ""} text-neutral-200`}>{body}</pre>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-neutral-800 bg-neutral-950 px-2 py-1">
      <div className="text-neutral-500">{label}</div>
      <div className="text-neutral-100 font-mono">{value}</div>
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-4">
      <div className="text-neutral-500 text-xs mb-2">Legend</div>
      <ul className="space-y-1 text-xs text-neutral-300">
        <li><Dot color="#60a5fa" /> read</li>
        <li><Sq color="#10b981" /> write</li>
        <li><Dot color="#fbbf24" /> bash</li>
        <li><Dia color="#a78bfa" /> fork / join</li>
        <li><Dot color="#ef4444" /> error</li>
        <li><Dot color="#737373" /> message</li>
      </ul>
    </div>
  );
}
function Dot({ color }: { color: string }) {
  return <span className="inline-block w-2 h-2 rounded-full mr-2 align-middle" style={{ background: color }} />;
}
function Sq({ color }: { color: string }) {
  return <span className="inline-block w-2 h-2 mr-2 align-middle" style={{ background: color }} />;
}
function Dia({ color }: { color: string }) {
  return <span className="inline-block w-2 h-2 mr-2 align-middle rotate-45" style={{ background: color }} />;
}
