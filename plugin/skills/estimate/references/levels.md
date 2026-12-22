# Effort and merge danger definitions

Copied from the user's own write-up dated December 2026. Do not reword. Only obvious typos are fixed. The sections on real-ticket data, charts, PR sample notes and other tools are left out.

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
- Task - Technical work without a direct user story. No spec item, no user-facing feature - just work that needs doing.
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
- S (under 4 hours): Changes that need some thought and could potentially take more time than anticipated. It isn't obvious how much time it would take.
	- **Bug**: A bug that's not very obvious but looks like something manageable and something that doesn't need a lot of effort or research
	- **Story, Task, New Feature**: 
		- A small to medium change or addition. Accommodated by the existing structure and architecture.
		- A new feature that's small enough to fit within 4 hours.
	- **Improvement, Maintenance**: 
		- A small to medium change to the existing codebase.
		- Small change that needs some leeway time to account for the possible complexity or investigation required.
	- **Query**: A query that requires some reading and detailed look on the codebase. We are unsure whether the ask can be implemented and we need to probably build some prototypes or POCs.
- M (4h-12h): A medium to large change that might have some nuances and things to probably plan out. Might require advice from others and might end up taking more time than anticipated.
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
	- **Query**: Impossible to take so much time.

**Guidance by issue type**
- **Bug:** mostly XS or S. M is possible, L is rare.
- **Story, Task, New Feature:** can be any size, but XS is unlikely.
- **Improvement, Maintenance:** mostly XS or S. M only when the change touches several components.
- **Query:** usually XS or S. If it needs more than 4h, convert it to a Task.

# Merge danger levels
| Level        | Meaning                                                                                                                                                                                                            | Review it needs                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| **Minimal**  | No behavioural change: docs, tests, copy.                                                                                                                                                                          | Skim.                                                                 |
| **Low**      | Contained or cosmetic. Failure would be visible and local. Includes tiny edits to shared styles where the worst case is a visual glitch.                                                                           | One reviewer, with a screenshot.                                      |
| **Moderate** | Shared component, global style or third-party iframe with a behavioural, accessibility or layout effect. Also a dependency major with code changes, or a data contract shared with BE.                             | Standard review, plus testing across pages, breakpoints and browsers. |
| **High**     | Any one of these: sitewide or multi-site reach with a silent failure; a framework or build-pipeline major; consent or tracking gating; a swapped third-party loader; a public package API change; deleted content. | Thorough review, a written test plan and QA.                          |
1. **FE packages:** the danger lands when a version is released and a site bumps it. Rate the package PR by what consumers will get, and rate the site bump separately. Two or more majors at once is High.
2. **Ignore generated bulk:** lockfiles, `dist/` and committed bundles. Line counts without them are the real size.
3. **Cross-system coupling:** a data key or API shape that BE also controls counts at least Moderate. For deleted content, ask BE rather than rating it yourself.

# What each level changes in /ticket

The ratings are the user's. What each one changes in the workflow is the plugin's proposal.

## Effort

| Effort | Before implementation | Research and review | Model |
| ------ | --------------------- | ------------------- | ----- |
| XS | Three-line brief with acceptance criteria, confirmed in one reply. | Code research in the main thread. 1 review round, code review a quick pass. | Sonnet; code review at low effort. |
| S | Brief and questions in chat. | Code and ticket research in the main thread. Up to 4 questions. Up to 2 review rounds. | Sonnet, medium effort. |
| M | A plan, grill-me on open questions, and Gate 1 on the full plan. | Code, ticket and design research. Up to 2 review rounds. | Opus at high effort for the plan and code review. One writer, research in parallel. |
| L | Solution design first: product review, architecture, program design, vertical slices. | Split into slices, each run with its own effort level. | One writer per slice. Parallel slices are parked. |

For M and L, research agents run in parallel. A back-end researcher joins when the ticket touches PHP, config, fields, migrations or an API. The code and standards reviewers run in parallel. The second round only checks fixes. Issues fixed after it are listed at Gate 2 as not reviewed again.

## Merge danger (nune verification depth)

| Level | Verification |
| ----- | ------------ |
| Minimal | `nune check` only. |
| Low | Plus `nune page` on the one affected page. |
| Moderate | Plus `nune page --baseline` before the change and `--compare --full` after, on every page that shows the changed components, and a steps file for every changed interaction. |
| High | Plus steps at mobile and desktop widths for every journey through the change, a written test plan, QA and the user's sign-off before the PR is ready. |

Rate a ticket up if it has a change that is hard to undo (config schema, update hooks, deleted data), touches personal data or permissions, or has open unknowns. /ticket rates merge danger again against the diff before the PR, and the higher rating wins.
