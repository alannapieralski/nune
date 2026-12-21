---
name: principle-guard-the-context-window
description: Use when context is filling up: large outputs, long files, repeated reads, or planning several agents. Send bulk to agents and keep summaries in the main thread.
---

# Guard the Context Window

A full context gives worse reasoning and halts progress. The main thread keeps decisions and summaries, not raw material.

- Send reading, searching and log trawling to an agent. Ask for 300 words or less with file and link pointers, not contents.
- Pass pointers to agents too: paths, ticket keys, a diff command. Do not paste files into briefs.
- Read a file yourself only when you will edit it or the summary left a gap. Read the lines you need, not the whole file.
- Trim command output: `| tail`, `| head`, `grep`. Never print a large file or a full log.
- Cap scope per phase. If a step needs more than one context, split it before you start.
- Start a fresh agent for each review round instead of reusing one that holds old output.
