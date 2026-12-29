In here we're defining metrics in which we evaluate how much time and effort would a ticket require. 
Some terminology used here are:
- Work type: A ticket type that's defined in Jira
- Effort level: A figure that evaluates how much time will be needed to resolve a ticket
- Merge danger: A mark of how much review time and QA is needed for the ticket based on the scope of all the changes

These aspects will pre-determine how much context, additional thought, planning, human time and overall effort will a ticket need before going into implementation. 

## What kind of work and systems are we working with in FE at numiko?
- Drupal sites
- Vue apps (typescript)
- FE npm packages (typescript)
- Vue prototypes (prototype template)

# Work type:
Types:
- Bug - A problem which impairs or prevents the functions of the product.
- Story - Anything that would appear as a named item in a client-facing specification. Like a new content type or component.
- Task - Technical work without a direct user story. No spec item, no user-facing feature — just work that needs doing.
	- Sub-task - The sub-task of the issue.
- New Feature - A new feature of the product, which has yet to be developed.
- Improvement - An improvement or enhancement to an existing feature or task.
- Maintenance - Smaller sized issue with some urgency, to be addressed during maintenance days.
- Query - A question or clarification required, relating to existing or planned functionality.

Ticket organisation:
- Epic - Groups related stories for a larger deliverable or phase

Discovery boards:
- Enhancement - Discovery idea.
- Idea - Discovery idea.

# Effort
We measure effort by rough time estimates. We tend to over-estimate how much time each issue will take unless the solution is really obvious. We do it because it's common to be stuck on something because of a scope-creep.

Each effort model is represented by work type.
## Effort levels
- XS (under 1 hour) - a really simple fix or change on the existing solution such as a change of colour, or just a simple couple of lines change. 
	- **Bug**: obvious bug that's easy to reason and resolve.
	- **Story, Task, New Feature**: Only if there is an existing structure that we can reuse. Little to none new ideas.
	- **Improvement, Maintenance**: Quick change that's easy to add because of the existing architecture. Something that's not complex enough to cause problems during development. 
	- **Query**: A simple query that can be answered by just having a quick look over the codebase.
- S (under 4 hours): Changes that need some thought and could potentially take more time then anticipated. It isn't obvious how much time it would take.
	- **Bug**: A bug that's not very obvious but looks like something manageable and something that doesn't need a lot of effort or research
	- **Story, Task, New Feature**: 
		- A small to medium change or addition. Accommodated by the existing structure and architecture.
		- A new feature that's small enough to fit within 4 hours.
	- **Improvement, Maintenance**: 
		- A small to medium change to the existing codebase.
		- Small change that needs some leeway time to account for the possible complexity or investigation required.
	- **Query**: A query that required some reading and detailed look on the codebase. We are unsure whether the ask can be implemented and we need to probably build some prototypes or POCs.
- M (4h-12h): A medium to large change that might have some nuances and things to probably plan out. Might require advise from others and might end up taking more time then anticipated.
	- **Bug**: A complicated or new bug that needs a lot of thought and effort to find the cause
	- **Story, Task, New Feature**: 
		- A complicated or big change or feature.
		- A small to medium feature that's a nuance to the codebase that might need more review and planning.
	- **Improvement, Maintenance**: Something that needs a lot of refactoring because of it not being quite fit to the existing architecture.
	- **Query**: No query should take that long
- L (over 12h): A large change or feature that will definitely take a lot of time. Will need a lot of pre-planning and consultation. Most likely something completely new or a big change
	- **Bug**: Very rare, must be an existing bug that has had multiple attempts at trying to be found and solved.
	- **Story, Task, New Feature**: A massive feature or something really nuanced to the codebase and our stack as a company. Needs prototypes, POCs, consultation and multiple meetings. 
	- **Improvement, Maintenance**: Same as bugs, really rare.
	- Query**: Impossible to take so much time.

**Guidance by issue type**
- **Bug:** mostly XS or S. M is possible, L is rare.
- **Story, Task, New Feature:** can be any size, but XS is unlikely.
- **Improvement, Maintenance:** mostly XS or S. M only when the change touches several components.
- **Query:** usually XS or S. If it needs more than 4h, convert it to a Task.

# Merge danger
[[Fixing the PR Bottleneck — Matt Pocock, AIHero#A human-friendly PR|Merge danger]] - an important concept that optimises the effort we put into a PR. It ties in with work type and effort, but is more related to the actual code that's been produced, and how it affects the codebase. 
The merge danger can be briefly evaluated before the implementation, but we will know it for sure only afterwards. 

Merge danger directly affects the time put into the ticket, as it needs a more careful review by both the PR's author and reviewer. 

## Other tools implementing merge danger
- CodeRabbit rates "Merge Risk" on five levels (Minimal to Critical). It also has a separate "Human review needed" rating of Light, Standard or Thorough.
- A published change-risk control tiers PRs from T0 to T3 by blast radius across declared components.
- Another tool (repowise) ranks a change by diff size against recent commits.

## Merge danger levels
Inspired by CodeRabbit's [Merge risk](https://docs.coderabbit.ai/pr-reviews/merge-risk) and aligned with how we work at Numiko.

| Level        | Meaning                                                                                                                                                                                                            | Review it needs                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| **Minimal**  | No behavioural change: docs, tests, copy.                                                                                                                                                                          | Skim.                                                                 |
| **Low**      | Contained or cosmetic. Failure would be visible and local. Includes tiny edits to shared styles where the worst case is a visual glitch.                                                                           | One reviewer, with a screenshot.                                      |
| **Moderate** | Shared component, global style or third-party iframe with a behavioural, accessibility or layout effect. Also a dependency major with code changes, or a data contract shared with BE.                             | Standard review, plus testing across pages, breakpoints and browsers. |
| **High**     | Any one of these: sitewide or multi-site reach with a silent failure; a framework or build-pipeline major; consent or tracking gating; a swapped third-party loader; a public package API change; deleted content. | Thorough review, a written test plan and QA.                          |
1. **FE packages:** the danger lands when a version is released and a site bumps it. Rate the package PR by what consumers will get, and rate the site bump separately. Two or more majors at once is High.
2. **Ignore generated bulk:** lockfiles, `dist/` and committed bundles. Line counts without them are the real size.
3. **Cross-system coupling:** a data key or API shape that BE also controls counts at least Moderate. For deleted content, ask BE rather than rating it yourself.
