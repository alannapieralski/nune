---
name: principle-prove-it-works
description: Use when you finish a task or are about to say it is done. Verify against the real artifact, not a proxy, a self-report or "it compiles".
---

# Prove It Works

Check the real thing: run the feature, read the actual value, inspect the diff. Proxies do not count: file times, an agent's own report, cached output, a passing typecheck alone.

- Write each criterion's proof before you build. The proof is a command, a page, a screenshot or a named person.
- Run it after the last edit, not before. Any fix since the last run makes the old result stale.
- When a check fails, suspect how you observed it before you suspect the system. Then look at the system.
- Script the check when you can. A command that reruns beats a one-time look.
- No evidence means unverified. Say "unverified", never "done".
