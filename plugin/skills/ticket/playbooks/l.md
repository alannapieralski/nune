# L playbook (over 12 hours)

An L ticket is split, then stops. Plan and code review on opus, high.

1. Phase 1: `nune start <KEY>`, `nune env` on Drupal, then write `context.md`.
2. Phase 2: code and ticket researchers, plus design and back end if needed, in parallel in one message. Then rate effort and merge danger.
3. Phase 3: up to 6 questions, one at a time.
4. Design the solution first: what the user sees, the architecture, the data shapes.
5. Split into vertical slices. Each slice delivers something a user can see or a check can prove, and is small enough for one fresh context. No horizontal layers.
6. For each slice, give: a name, the criteria it covers (ticket wording kept word for word), its proof, its files, its own effort and merge danger rating, and what it depends on.
7. Gate 1 on the split. Wait for approve, change or stop.
8. Stop. Do not implement. Say that each slice now runs as its own `/ticket <KEY> <slice context> --effort <level> --danger <level>`, in order. Parallel slices are parked.
9. Run `nune stop`. The run folder keeps `context.md`: each slice reads it and researches only what its own files need.
