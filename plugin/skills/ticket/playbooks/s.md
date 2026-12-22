# S playbook (under 4 hours)

Copy these steps into the todo list. Research in this thread. Reviewers: sonnet, medium. Up to two review rounds.

1. Phase 1: `nune start <KEY>`, `nune env` on Drupal, then write `context.md`.
2. Phase 2: read the code, the ticket's comments and links, and the back end if needed, yourself, no researcher agent, then rate effort and merge danger.
3. Phase 3: up to 4 questions. Park the rest as assumptions the user accepts.
4. Phase 4: brief and a short plan (steps and files). Ticket criteria word for word, each with its proof. Vague ones flagged, new ones marked `(proposed)`. Gate 1.
5. Phase 5: fixtures if no page shows the change. Baselines if merge danger is Moderate or High, or config will change.
6. Phase 6: implement. Single tests as you go. `nune check --changed` passes. Do not commit.
7. Phase 7: `nune:verify-site`, one result per criterion, before any review.
8. Phase 8: both reviewers in parallel (sonnet, medium). Round 2 only for the reviewers whose issues you fixed.
9. Phase 9: Gate 2 with every criterion, then `nune stop` and suggest `/nune:pr`.
