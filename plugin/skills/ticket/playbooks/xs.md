# XS playbook (under 1 hour)

Copy these steps into the todo list. Research in this thread. One review round.

1. Phase 1: `nune start <KEY>`, `nune env` on Drupal, then write `context.md`.
2. Phase 2: read the code or back end yourself, no researcher agent, then rate effort and merge danger.
3. Phase 3: up to 2 questions, only for what the ticket and code cannot answer.
4. Phase 4: three-line brief. Keep the ticket's criteria word for word, each with its proof. Out of scope and exit in one line. Gate 1 in one reply.
5. Phase 5: fixtures if no page shows the change. Baselines if merge danger is Moderate or High, or config will change. With Minimal, none unless something needs comparing.
6. Phase 6: make the smallest change that meets every criterion. `nune check --changed` passes. Do not commit.
7. Phase 7: `nune:verify-site`, one result per criterion, before any review. With Minimal, one piece of evidence per criterion is enough.
8. Phase 8: one round, `nune:code-reviewer` (sonnet, low, quick pass for obvious bugs) and `nune:standards-reviewer` (sonnet, medium) in parallel. Skip neither. Confirm or reject each issue with a reason, then fix.
9. Phase 9: Gate 2 with every criterion, then `nune stop` and suggest `/nune:pr`.
