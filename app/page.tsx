"use client";

import { useState } from "react";

export default function HomePage() {
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw: text, title: title || undefined }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `upload failed (${res.status})`);
      }
      const j = await res.json();
      window.location.href = `/runs/${j.id}`;
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) {
      setError("file too large (8MB max)");
      return;
    }
    const txt = await f.text();
    setText(txt);
    if (!title) setTitle(f.name.replace(/\.(jsonl?|txt)$/i, ""));
  }

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-semibold text-neutral-100">
          Audit timeline for Claude Code Dynamic Workflow runs
        </h1>
        <p className="mt-2 text-neutral-400 max-w-2xl">
          Drop a session transcript, get a vertical-time map of every subagent, tool call, and file write. Click any node for the prompt, output, or diff. Export as a markdown audit log to paste into a PR.
        </p>
        <div className="mt-3 flex gap-3 text-sm">
          <a href="/demo" className="rounded bg-violet-600 hover:bg-violet-500 px-3 py-1.5 text-white">
            See the demo
          </a>
          <a href="/about" className="rounded border border-neutral-700 hover:border-neutral-500 px-3 py-1.5 text-neutral-300">
            How it works
          </a>
        </div>
      </section>

      <section className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
        <h2 className="text-lg font-medium text-neutral-100 mb-3">Upload or paste a transcript</h2>
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Run title (optional)"
              className="flex-1 bg-neutral-950 border border-neutral-800 rounded px-3 py-2 text-neutral-100"
            />
            <label className="rounded border border-neutral-700 hover:border-neutral-500 px-3 py-2 text-sm text-neutral-300 cursor-pointer text-center">
              Choose file
              <input type="file" accept=".jsonl,.json,.txt" className="hidden" onChange={onFile} />
            </label>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            placeholder='Paste session.jsonl content here. One JSON object per line. Supports Claude Code transcript format and any JSONL with type: "user" | "assistant" | "tool_use" | "tool_result".'
            className="w-full font-mono text-xs bg-neutral-950 border border-neutral-800 rounded p-3 text-neutral-200"
          />
          <div className="flex items-center gap-2">
            <button
              onClick={submit}
              disabled={busy || text.trim().length === 0}
              className="rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-2 text-white text-sm"
            >
              {busy ? "Parsing..." : "Parse and render"}
            </button>
            <span className="text-xs text-neutral-500">
              Stored privately on a session cookie. No login. 14-day retention.
            </span>
          </div>
          {error && <div className="text-rose-400 text-sm">{error}</div>}
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
        <Card title="Built for review" body="See exactly which subagent touched which file. Filter to file writes only when you want the receipts." />
        <Card title="Built for auditors" body="Export the whole run as a markdown log. Drop it into the PR and the auditor has a paper trail." />
        <Card title="Built for incident response" body="When a Dynamic Workflow ships a broken commit, you need to know which lane introduced the regression. This shows you in one scroll." />
      </section>
    </div>
  );
}

function Card({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/40 p-4">
      <div className="font-medium text-neutral-100 mb-1">{title}</div>
      <div className="text-neutral-400">{body}</div>
    </div>
  );
}
