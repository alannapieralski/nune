# M playbook (4 to 12 hours)

Copy these steps into the todo list. Plan and code review on opus, high. Standards review and research on sonnet, medium. Three review rounds each.

1. Phase 1: confirm effort and merge danger.
2. Phase 2: code, ticket and design researchers in parallel in one message. Design only with a Figma link.
3. Phase 3: up to 6 questions, one at a time. Use `principle-attack-the-premise` on any assumption the plan depends on and the research cannot confirm.
4. Phase 4: brief and full plan: approach, files, risks, order of work, and how each criterion is proved. Ticket criteria word for word. Gate 1 on the full plan.
5. `nune start <KEY>`. Phase 5 baseline if merge danger is Moderate or High.
6. Phase 6: implement in small steps, each ending in a check (`principle-prove-it-works`). Do not commit.
7. Phase 7: code review loop, up to 3 rounds, `nune:code-reviewer` with `model: "opus"`.
8. Phase 8: standards review loop, up to 3 rounds.
9. Phase 9: `nune:verify-site` at the depth merge danger sets.
10. Phase 10: Gate 2, `nune stop`, suggest `/nune:pr`.
