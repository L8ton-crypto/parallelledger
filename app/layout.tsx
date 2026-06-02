import "./globals.css";
import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";

export const metadata: Metadata = {
  title: "ParallelLedger - audit timeline for Claude Code dynamic-workflow runs",
  description: "Render every subagent, tool call, and file write from a Claude Code Dynamic Workflow session as a vertical-time swimlane map. Free, no signup.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-neutral-950 text-neutral-200 antialiased">
        <header className="border-b border-neutral-800">
          <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
            <a href="/" className="font-semibold tracking-tight text-neutral-100">
              ParallelLedger
            </a>
            <nav className="text-sm text-neutral-400 flex gap-4">
              <a href="/demo" className="hover:text-neutral-100">Demo</a>
              <a href="/about" className="hover:text-neutral-100">About</a>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 py-8 text-xs text-neutral-500">
          Free portfolio app by Leighton Rice. Not affiliated with Anthropic.
        </footer>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
