import Timeline from "@/components/Timeline";
import { SAMPLE_RUN } from "@/lib/sample";

export const metadata = {
  title: "Demo - ParallelLedger",
  description: "A hand-crafted sample of a 5-subagent parallel code review run.",
};

export default function DemoPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-100">Demo run</h1>
        <p className="text-neutral-400 mt-1 max-w-2xl">
          {SAMPLE_RUN.title}. An orchestrator on lane 0 spawns four reviewer subagents at the 6-second mark. The correctness reviewer hits a tsc failure and ships a fix. Findings land back at 122s. The orchestrator writes a single PR summary.
        </p>
      </div>
      <Timeline run={SAMPLE_RUN} />
      <div className="text-xs text-neutral-500">
        This sample is hard-coded. To render your own run, upload a session JSONL on the <a className="underline" href="/">home page</a>.
      </div>
    </div>
  );
}
