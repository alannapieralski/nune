# M playbook (4 to 12 hours)

Copy these steps into the todo list. Plan and code review on opus, high. Standards review and research on sonnet, medium. Up to two review rounds.

1. Phase 1: `nune start <KEY>`, `nune env` on Drupal, then write `context.md`.
2. Phase 2: code and ticket researchers, plus design with a Figma link and back end if needed, in parallel in one message, then rate effort and merge danger from the findings.
3. Phase 3: up to 6 questions, one at a time. Use `principle-attack-the-premise` on any assumption the plan depends on and the research cannot confirm.
4. Phase 4: brief and full plan: approach, files, risks, order of work, and how each criterion is proved. Ticket criteria word for word. Gate 1 on the full plan.
5. Phase 5: fixtures if no page shows the change. Baselines if merge danger is Moderate or High, or config will change.
6. Phase 6: implement in small steps, each ending in a check (`principle-prove-it-works`). `nune check --changed` passes. Do not commit.
7. Phase 7: `nune:verify-site`, one result per criterion, before any review.
8. Phase 8: both reviewers in parallel, `nune:code-reviewer` with `model: "opus"`. Round 2 only for the reviewers whose issues you fixed.
9. Phase 9: Gate 2 with every criterion, then `nune stop` and suggest `/nune:pr`.
