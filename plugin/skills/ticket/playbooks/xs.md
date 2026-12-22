# XS playbook (under 1 hour)

Copy these steps into the todo list. Models: sonnet, medium. One review round.

1. Phase 1: `nune start <KEY>`, `nune env` on Drupal, then write `context.md`.
2. Phase 2: with `--effort XS`, one code or back-end researcher only. Otherwise the researchers you need in parallel in one message, then rate effort and merge danger from the findings.
3. Phase 3: up to 2 questions, only for what the ticket and code cannot answer.
4. Phase 4: three-line brief. Keep the ticket's criteria word for word, each with its proof. Out of scope and exit in one line. Gate 1 in one reply.
5. Phase 5: fixtures if no page shows the change. Baselines if merge danger is Moderate or High, or config will change.
6. Phase 6: make the smallest change that meets every criterion. `nune check --changed` passes. Do not commit.
7. Phase 7: `nune:verify-site`, one result per criterion, before any review.
8. Phase 8: one round, `nune:code-reviewer` (sonnet, medium) and `nune:standards-reviewer` in parallel. Confirm or reject each issue with a reason, then fix.
9. Phase 9: Gate 2 with every criterion, then `nune stop` and suggest `/nune:pr`.
