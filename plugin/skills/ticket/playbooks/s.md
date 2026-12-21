# S playbook (under 4 hours)

Copy these steps into the todo list. Models: sonnet, medium. Two review rounds each.

1. Phase 1: confirm effort and merge danger.
2. Phase 2: code and ticket researchers in parallel in one message.
3. Phase 3: up to 4 questions. Park the rest as assumptions the user accepts.
4. Phase 4: brief and a short plan (steps and files). Ticket criteria word for word, each with its proof. Vague ones flagged, new ones marked `(proposed)`. Gate 1.
5. `nune start <KEY>`. Phase 5 baseline if merge danger is Moderate or High.
6. Phase 6: implement. Typecheck and single tests as you go. Do not commit.
7. Phase 7: code review loop, up to 2 rounds, fresh `nune:code-reviewer` each round (sonnet, medium).
8. Phase 8: standards review loop, up to 2 rounds.
9. Phase 9: `nune:verify-site`, one result per criterion.
10. Phase 10: Gate 2, `nune stop`, suggest `/nune:pr`.
