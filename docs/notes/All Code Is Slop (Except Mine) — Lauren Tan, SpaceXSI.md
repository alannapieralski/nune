Source: https://www.youtube.com/watch?v=O_zcc6Xl12g
## We need to move from a low trust environment to high trust environment. 
We need to make sure that we optimise every level of the pyramid.

*(Slide not included)*
- Deterministic
	- Codebase: Using the code itself. Making sure that good patterns, design systems, type systems are in place, and force agents to follow them by default. 
	- Static analysis (Lint, Typecheck, CICD)
- Verification:
	- Runtime
		- Playwright
		- [Bombadil](https://github.com/antithesishq/bombadil)
		- Chrome DevTools MCP
		- Feature maps
	- Formal
		- TLA+ model checking of major user flows, such as notifications across devices
		- Lean proofs for a custom virtualisation library, checking for flicker and jitter
- Prose:
	- Rules
	- Skills
	- Claude.md


## Organic architecture
An idea that a codebase should be lean and following good patterns. Avoiding patches, workarounds, code debt and flaky patterns, to make sure that only the good stuff is copied by the agent, and non of the bad stuff.

### Dune
XAI implementation of that for Grok Bot is the Dune framework (https://github.com/Dahhrk/dark-factory/blob/main/docs/dune-method.md)

*(Slide not included)*


Core ideas:
- Nuance tends to lead to slop
	- There's some concepts or tools that should never be used in each codebase. Make sure to document it, and BAN IT
- Don't use markdown
	- Can get stale
	- Bloats the codebase
	- Writing down the justification for not doing a specific thing right, which should not be the idea. It's against the organic architecture
- Don't do patches or quick fixes, e.g. setTimeout
### Directory structure
*(Slide not included)*
They're using a dependency graph analyser to ban the imports between the electron-renderer and electron-main.
An example of one less theme to think about during code review.

## Testing
*(Slide not included)*
