export const metadata = {
  title: "About - ParallelLedger",
  description: "Why an audit timeline for Claude Code Dynamic Workflows exists, and how the parser works.",
};

export default function AboutPage() {
  return (
    <div className="prose prose-invert max-w-3xl">
      <h1 className="text-2xl font-semibold text-neutral-100">About ParallelLedger</h1>
      <p className="text-neutral-300 mt-3">
        Claude Code Dynamic Workflows let one orchestrator spawn up to 1,000 parallel subagents in a single session with iterative verification and resumable state. The pitch is decomposed-and-conquered large tasks. The friction nobody is talking about: who reviews what 1,000 subagents touched, in what order, against which files. The answer today is a JSONL session log and a session id.
      </p>
      <p className="text-neutral-300 mt-3">
        ParallelLedger renders that log as a vertical-time map. Each subagent is a swimlane. Each tool call and file write is a node. Branches mark where the orchestrator spawned a child. Click any node for the prompt, output, or diff. Filter to file writes only when you want the receipts. Export the whole run as a markdown audit log to paste into a PR.
      </p>

      <h2 className="text-lg font-medium text-neutral-100 mt-8">What it parses</h2>
      <p className="text-neutral-300 mt-2">
        The parser accepts JSONL or a single JSON array. Each entry can be a Claude Code transcript record with type user, assistant, tool_use, or tool_result. Sessions and parent_session_id fields are read to infer subagent lanes. Task tool-use entries are treated as forks that spawn a new lane.
      </p>
      <p className="text-neutral-300 mt-2">
        The parser is tolerant. Unknown shapes are skipped, malformed lines are dropped, and the rest of the timeline still renders. If your transcript format is different and you want it supported, file the gap on the kanban.
      </p>

      <h2 className="text-lg font-medium text-neutral-100 mt-8">What it does not do</h2>
      <ul className="text-neutral-300 mt-2 list-disc pl-6">
        <li>It does not call the Anthropic API. Nothing is replayed. The log is the source of truth.</li>
        <li>It does not store full prompts or outputs beyond 8KB per node. Anything larger is truncated for storage.</li>
        <li>It does not have an account system. Your run is tied to a session cookie. Wipe cookies to lose access.</li>
        <li>It does not redact secrets in your transcript. If your log contains an API key, the rendered timeline will too. Strip before upload.</li>
      </ul>

      <h2 className="text-lg font-medium text-neutral-100 mt-8">Privacy and retention</h2>
      <p className="text-neutral-300 mt-2">
        Uploaded runs are stored in Postgres with a session-cookie owner id. The default retention is 14 days. There is no analytics tracker on uploaded content - only Vercel Analytics on page views, no per-run telemetry.
      </p>

      <h2 className="text-lg font-medium text-neutral-100 mt-8">Who built this</h2>
      <p className="text-neutral-300 mt-2">
        Leighton Rice, an AI architect shipping production apps overnight. Source on GitHub. The kanban is open at <a className="text-violet-400 hover:text-violet-300" href="https://arc-forge-rho.vercel.app/">arc-forge</a>. If you want a custom transcript format supported or a CLI wrapper, file a card.
      </p>
    </div>
  );
}
