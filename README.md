# ParallelLedger

Audit timeline for Claude Code Dynamic Workflow runs.

Upload a session transcript (JSONL), get a vertical-time swimlane map of every subagent, tool call, and file write. Click any node for the prompt, output, or diff. Export as markdown for the PR audit log.

## Stack

- Next.js 15 + React 18 + TypeScript
- Tailwind dark mode, mobile-first
- @neondatabase/serverless (edge runtime)
- @vercel/analytics + @vercel/speed-insights
- Cookie-based session ownership, no login

## Routes

- `/` upload / paste
- `/demo` hand-crafted sample run
- `/about` what it does and does not do
- `/runs/[id]` rendered timeline
- `/api/runs` POST (parse + save) / GET (list)
- `/api/runs/[id]` GET (json) / DELETE
- `/api/runs/[id]/export` GET (markdown)
- `/api/health` GET

## Privacy

Runs are tagged with a session cookie owner id. Default 14-day retention. No analytics on uploaded content.
