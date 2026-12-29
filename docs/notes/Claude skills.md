A bank of skills that I deem useful. If I do use them, they get added to [[Claude skills repertoire]]
# pstack
Use [`/poteto-mode`](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/SKILL.md) at the start of a task. it reads your request, picks from a set of playbooks, and runs the other skills as the steps need them. (try with cursor)

## Playbooks
- [investigation](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/investigation.md)
- [bug-fix](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/bug-fix.md)
- [refactoring](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/refactoring.md)
- [prototype](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/prototype.md)
- [eval](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/eval.md)
- [babysit](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/babysit.md)
- [pause safely](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/pause-safely.md)
- [worktree cleanup](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/worktree-cleanup.md)

## Principles
Twenty-four short skills, one principle each. `poteto-mode` indexes them inline and reads that index at task start. the standalone files are there so other skills can reference a principle by name, and so the index can point at the full rule for each.
https://github.com/cursor/plugins/tree/main/pstack#principles

## Skills
- [`/how`](https://github.com/cursor/plugins/blob/main/pstack/skills/how/SKILL.md)
- [`/why`](https://github.com/cursor/plugins/blob/main/pstack/skills/why/SKILL.md)
- [`/recall`](https://github.com/cursor/plugins/blob/main/pstack/skills/recall/SKILL.md)
- [`/ketchup`](https://github.com/cursor/plugins/blob/main/pstack/skills/ketchup/SKILL.md)
- [`/blast-radius`](https://github.com/cursor/plugins/blob/main/pstack/skills/blast-radius/SKILL.md)
- [`/arena`](https://github.com/cursor/plugins/blob/main/pstack/skills/arena/SKILL.md)
- [`/automate-me`](https://github.com/cursor/plugins/blob/main/pstack/skills/automate-me/SKILL.md)
- [`/reflect`](https://github.com/cursor/plugins/blob/main/pstack/skills/reflect/SKILL.md)
- [`/correct`](https://github.com/cursor/plugins/blob/main/pstack/skills/correct/SKILL.md)
- [`/no-prose`](https://github.com/cursor/plugins/blob/main/pstack/skills/no-prose/SKILL.md)
- [`/teach`](https://github.com/cursor/plugins/blob/main/pstack/skills/teach/SKILL.md)
- [`/tdd`](https://github.com/cursor/plugins/blob/main/pstack/skills/tdd/SKILL.md)
- [`/no-comments`](https://github.com/cursor/plugins/blob/main/pstack/skills/no-comments/SKILL.md)
- [`/typescript-best-practices`](https://github.com/cursor/plugins/blob/main/pstack/skills/typescript-best-practices/SKILL.md)
- [`/show-me-your-work`](https://github.com/cursor/plugins/blob/main/pstack/skills/show-me-your-work/SKILL.md)
- [`/create-verification-skill`](https://github.com/cursor/plugins/blob/main/pstack/skills/create-verification-skill/SKILL.md)
	- [`/maintain-verification-skill`](https://github.com/cursor/plugins/blob/main/pstack/skills/maintain-verification-skill/SKILL.md)
- [`/create-formal-verification-skill`](https://github.com/cursor/plugins/blob/main/pstack/skills/create-formal-verification-skill/SKILL.md)
	- [`/maintain-formal-verification-skill`](https://github.com/cursor/plugins/blob/main/pstack/skills/maintain-formal-verification-skill/SKILL.md)
- [`/unslop`](https://github.com/cursor/plugins/blob/main/pstack/skills/unslop/SKILL.md)
- [`/bro`](https://github.com/cursor/plugins/blob/main/pstack/skills/bro/SKILL.md)
- [`/technical-writing`](https://github.com/cursor/plugins/blob/main/pstack/skills/technical-writing/SKILL.md)
# Matt Pocock
## Engineering
User invoked:
- **[triage](https://github.com/mattpocock/skills/blob/main/skills/engineering/triage/SKILL.md)**
- **[improve-codebase-architecture](https://github.com/mattpocock/skills/blob/main/skills/engineering/improve-codebase-architecture/SKILL.md)**
- **[retro](https://github.com/mattpocock/skills/blob/main/skills/engineering/retro/SKILL.md)**
Model invoked:
- **[prototype](https://github.com/mattpocock/skills/blob/main/skills/engineering/prototype/SKILL.md)**
- **[research](https://github.com/mattpocock/skills/blob/main/skills/engineering/research/SKILL.md)**
- **[tdd](https://github.com/mattpocock/skills/blob/main/skills/engineering/tdd/SKILL.md)**
- **[codebase-design](https://github.com/mattpocock/skills/blob/main/skills/engineering/codebase-design/SKILL.md)**
- **[code-review](https://github.com/mattpocock/skills/blob/main/skills/engineering/code-review/SKILL.md)**
- **[pr](https://github.com/mattpocock/skills/blob/main/skills/engineering/pr/SKILL.md)**

## Productivity
User invoked:
- **[grill-me](https://github.com/mattpocock/skills/blob/main/skills/productivity/grill-me/SKILL.md)**
- **[teach](https://github.com/mattpocock/skills/blob/main/skills/productivity/teach/SKILL.md)**
Model invoked:
**[writing-for-agents](https://github.com/mattpocock/skills/blob/main/skills/productivity/writing-for-agents/SKILL.md)**


# Notes
- Protocols is an interesting idea that could improve how standards work for Numiko. See [poteto-mode](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/SKILL.md) for more info.
- Many of those skills could be improved to be more specific to Numiko. Worth forking https://github.com/cursor/plugins/tree/main/pstack#make-it-yours.
- [`/automate-me`](https://github.com/cursor/plugins/blob/main/pstack/skills/automate-me/SKILL.md) Could be really useful to create the workflow skill later
