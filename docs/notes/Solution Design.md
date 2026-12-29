Source: [[Why Software Factories Fail]]

Working out _how_ to solve a problem before you build it, from understanding the need through to a plan you can build from.
### Product review
**The goal:** make sure everyone agrees on what you're building and why, before anyone thinks about how.
- Understanding the problem we're solving
- Measuring success
- What's the desired behaviour
	- how the feature should act from the user's point of view
	- edge cases
	- error states
- Looking at mock ups
### Architecture
**The goal:** decide how the feature fits into the system as a whole, at the level of components and how they connect.
- System design
	- The big-picture view: which services, apps, modules or third parties are involved, and how data flows between them.
- Component contracts
	- The agreed interfaces between parts: API endpoints, request and response shapes, events, props passed between front-end components
- Data models
	- What data exists, its shape, where it lives and how it relates to other data: entities, fields, content types, database tables.
- Constraints
	- The non-negotiables that limit your options: performance budgets, security, accessibility (WCAG), browser support, hosting limits, deadlines, budget, existing tech you have to use.
### Program design
**The goal:** zoom in from the system to the code. Decide how the code itself will be structured.
- Types and method signatures
	- Define the shapes of the data and the functions before you write the bodies. This makes you think about inputs, outputs and failure cases, and gives reviewers something concrete to react to.
- Test approaches and seams
	- Decide how you'll test it: unit, integration, end-to-end. A seam is a point in the code where you can swap in a fake or mock.
- Program layout and call stacks
	- Where the files live and what calls what. If you trace the call path for a typical request ("user clicks, handler, service, API, render"), the design becomes concrete and awkward dependencies show up.
- Component trees and dependency injection
	- For UI, the component hierarchy: which parent owns state, what gets passed down, where data is fetched. Dependency injection means a component _receives_ what it depends on (services, config, clients) instead of creating it itself. That keeps parts loosely coupled and easy to test.
### Vertical slices
**The goal:** plan how to deliver the work in small pieces that each work end to end.
- Order of implementation
	- Which slice comes first? Usually the thinnest path that proves the architecture works end to end, sometimes called a "walking skeleton". Then layer features on from there, riskiest or most valuable first.
- Multi-repo coordination
	- If the change spans several repositories (theme, back end, a shared package), plan the order of merges and releases. Some changes have to ship before others, for example the API before the front end that uses it, and shared packages may need a version bump.
- Incremental PRs
	- Break the work into small, reviewable pull requests rather than one huge one. Small PRs are reviewed faster and more carefully, are easier to roll back, and keep the main branch close to releasable.
- Align on validation steps
	- For each slice, agree how you'll prove it works: what to test manually, what QA checks, what the reviewer looks for, what counts as accepted. This links back to the success measures and desired behaviour from step 1.

*(Slide not included)*

*(Slide not included)*
