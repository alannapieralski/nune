# Old workflow

![[ai_agent_workflow.jpg]]



# New Workflow
The workflow will mostly be carried through the use of agent [[Claude skills|skills]].
## What do we want to achieve and how are we doing it?
1. Make the process of ticket resolution faster
	 - [ ] Put more thought and effort before going straight into implementation
	 - [ ] Minimise manual review in between prompts. Let the agent finish the whole loop, but make sure that the implementation is correct before diving deep into it afterwards.
	 - [ ] Get rid of humans inside of the Implementation + Verification loop
	 - [ ] Give the agent all the necessary context it needs to achieve the success criteria 
2. Make sure that the code quality is the same or better
	- [ ] Follow the framework
	- [ ] Optimise Claude setup
	- [ ] Automate QA testing
	- [ ] Automate testing and QA locally
	- [ ] Widen your use of skills
3. Help making the PR review a quicker and more seamless process
	- [ ] Improve AI code review to minimise nitpicks on the PR review
	- [ ] Improve the verification process and make it trustable
	- [ ] State charts for peer review
	- [ ] Improve description

## The workflow
1. Research: Defining all of the context needed to feed into the init skill.
	1. Define the levels of context and effort needed per ticket ([[Work type, effort and scope of a ticket]])
		1. Based on ticket type and severity we need to think about [[Solution Design]]
			1. Product review, 
			2. Architecture, 
			3. Program design, 
			4. Vertical slices.
		2. Create a skill that evaluates that. Skill that could be used even during a stand up to get a better idea about the scope of the change. It would also be a good tool for estimation. `/estimate`
2. Prototyping (optional)
	1. scratch bash code
	2. An actual implementation but scrappy and light
	3. Might use the prototype starter
3. Implementation
	1. Through the `/investigate` or `/ticket` skill
		1. We just need to initialise the implementation in a separate agent with Sonnet 5.5 medium
4. Verification
	1. Static analysis: First step after implementation (Can be added through claude hooks)
		1. Lint (applies to `Vue` and `JS`, but Twig lint will add `twig` into the equation)
			1. https://github.com/dmmulroy/anti-slop Opinionated Oxlint rules that reject low-evidence and low-signal TypeScript and JavaScript patterns
			2. Useful CI: Biome, knip, jscpd, `tsc --noEmit`, dependency-cruiser, link checker, AI-writing detector, file-length check.
				1. https://github.com/Miyamura80/Electron-Template#features
		2. Type-check (TypeScript)
		3. `madge --circular` to catch circular imports??
		4. SDC language server for checking props against `component.yml`
		5. `knip` to find dead code and unused dependencies
		6. Investigate some more of these lint checks and static analysis
	2. Code review (used in critical code) - review of logic, bugs, architecture, decisions, code quality, performance, etc.
	3. Standards review (always used) - review against the standards that define what good codebase look like. Makes sure that the changes help with maintainability
	4. Runtime
		- **Visual regression** with Playwright screenshots
		- Chrome DevTools MCP (for bugs and console checks)
		- Property-based testing with [Bombadil](https://github.com/antithesishq/bombadil)
		- UI
			- Testing against the criteria and designs
			- Regression testing
		- axe-core inside Playwright, failing on any console error or uncaught exception
	- Formal
		- Tests (Applies for FE packages)
		-  TDD?
	- Other testing worth a look
		- **Model-based testing**: generate random sequences of actions and compare the component against a tiny model of how it should behave.
		- **Mutation testing** (Stryker): it makes small deliberate bugs in your code and checks the tests catch them. This tells you whether AI-written tests actually test anything, and it's cheap on packages this small.
5. QA
	1. A manual check if it works against the acceptance criteria having in mind all the edge cases
6. Peer review and CI
	1. An automated AI review using a different model / service
	2. A skill that enriches the PR
7. Improvements to the system
	1. Create a mechanism to improve on the automated review without much overhead of doing that. Check [[Fixing the PR Bottleneck — Matt Pocock, AIHero#Review the system|here]]
	2. Explore evals for skills. https://github.com/Dahhrk/dark-factory/blob/main/docs/feature-maps.md#how-do-i-trust-my-agents-more

### Skills by workflow step
1. Research
	1. investigate
	2. FE estimation (to be made)
	3. slice check (to be made)
	4. **[grill-me](https://github.com/mattpocock/skills/blob/main/skills/productivity/grill-me/SKILL.md)**
	5. **[teach](https://github.com/mattpocock/skills/blob/main/skills/productivity/teach/SKILL.md)**
	6. **[research](https://github.com/mattpocock/skills/blob/main/skills/engineering/research/SKILL.md)**
	7. [`/teach`](https://github.com/cursor/plugins/blob/main/pstack/skills/teach/SKILL.md)
		1. [`/how`](https://github.com/cursor/plugins/blob/main/pstack/skills/how/SKILL.md)
		2. [`/why`](https://github.com/cursor/plugins/blob/main/pstack/skills/why/SKILL.md)
	8. [`/blast-radius`](https://github.com/cursor/plugins/blob/main/pstack/skills/blast-radius/SKILL.md)
2. Prototyping
	1. **[prototype](https://github.com/mattpocock/skills/blob/main/skills/engineering/prototype/SKILL.md)**
	2. [prototype](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/prototype.md)
	3. poc (to be made)
3. Implementation
	1. [`/typescript-best-practices`](https://github.com/cursor/plugins/blob/main/pstack/skills/typescript-best-practices/SKILL.md)
	2. [`/tdd`](https://github.com/cursor/plugins/blob/main/pstack/skills/tdd/SKILL.md)
	3. [`/arena`](https://github.com/cursor/plugins/blob/main/pstack/skills/arena/SKILL.md)
	4. [`/show-me-your-work`](https://github.com/cursor/plugins/blob/main/pstack/skills/show-me-your-work/SKILL.md)
	5. [`/ketchup`](https://github.com/cursor/plugins/blob/main/pstack/skills/ketchup/SKILL.md)
	6. [`/bro`](https://github.com/cursor/plugins/blob/main/pstack/skills/bro/SKILL.md)
	7. **[improve-codebase-architecture](https://github.com/mattpocock/skills/blob/main/skills/engineering/improve-codebase-architecture/SKILL.md)**
	8. **[codebase-design](https://github.com/mattpocock/skills/blob/main/skills/engineering/codebase-design/SKILL.md)**
4. Verification
	1. [`/blast-radius`](https://github.com/cursor/plugins/blob/main/pstack/skills/blast-radius/SKILL.md)
	2. Any or all code review
	3. numiko-review
5. QA
	1. Skill for regression testing
6. Peer review and CI
	1. /create-pr-description (needs improvements)
	2. Review PR (to be made)
7. Improvements to the system
	1. **[retro](https://github.com/mattpocock/skills/blob/main/skills/engineering/retro/SKILL.md)**
	2. [`/reflect`](https://github.com/cursor/plugins/blob/main/pstack/skills/reflect/SKILL.md)
	3.  [`/correct`](https://github.com/cursor/plugins/blob/main/pstack/skills/correct/SKILL.md)
	4. [`/automate-me`](https://github.com/cursor/plugins/blob/main/pstack/skills/automate-me/SKILL.md)
	5. **[writing-for-agents](https://github.com/mattpocock/skills/blob/main/skills/productivity/writing-for-agents/SKILL.md)**
	6. /claude-de-bloater:debloat-file
	7. /claude-de-bloater:debloat-scan
