Dune is a framework for building an agent-friendly architecture to build our trust in that agents will do a good job implementing features to minimise the human in the loop during development and the need of human review.
For Grok specifically it is an Electron architecture method. You can read the whole talk write up [here](https://github.com/Dahhrk/dark-factory/blob/main/docs/dune-method.md) or watch it [here](https://maven.com/p/e23d9c).

It is an ideology of how to use AI effectively. It feeds on the idea that code has been solved, but engineering has not. It promotes the idea of engineers being gardeners of the solutions that now can be built by anyone. Read [[Let a thousand gardens bloom]]

# Trust
Trust is a big idea in Dune. No trust in that agents will do the right job leads to micromanagement, and so human in the loop. It makes it impossible to parallelise. We become the bottleneck for the agent. 
Because of the system built to increase trust, Lauren Tan has been able to merge hundreds and thousands of PRs every month; some of them in her sleep. 

## How do we trust agents?

### Verification
Teach your agents how to use the tools to verify the feature is correct. It will not make sure that the feature is correct, but it will verify if it's working as expected, which is a good way forward already. 
- Chrome dev tool protocol or iOS simulator. Teach it how to take traces and programmatic control.
- Give it all the tools you would otherwise use to do the same job
### Encapsulation of the way of work through Skills
Define the way you work to solve any piece of work, and put it in an MD file. 
It's both good to document it in general, for example, for people being onboarded, but it also teaches an agent on how to do things. 
It doesn't have to be done all at once. If you build a system where you can just quickly spin up a skill after any annoyance, you will have created a system that encapsulates all the ways you work. 
Other things to try:
- [eval](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/eval.md) your skills. 
	- great for maintaining skills, but takes a lot of effort.
	- You want to be back seating the evals, unless a proper verification system is built.
	- Hillclimb - keep looping on the eval until we reach the highest score. Hands off.
- Use cloud agents once you build the trust mechanisms.
	- Run grok bot to run the dev env and same skills in a VM and reproduce the issue automatically to assess the ticket automatically, and come up with a solution.
### Agent-friendly codebase
There's many ways to build an agent-friendly codebase. Most of these rely on well-defined patterns of clean code that we've been learning about for many years now. 
Drupal is specifically good for that because of it's well defined structure.

It is important though, that we make sure that the codebase is the source of truth of our patterns. Agents will not write any bad code, if everything around it is good and well defined code with obvious structure to define a new feature. 
#### Agents like to copy the nearest pattern
Dune assumes many contributors arrive with a **narrow prompt**, a **few nearby files**, and **no complete model** of the system. Agents are the extreme case of that. Humans under time pressure are the mild case.

The job of the architecture:
> Make the locally obvious change the globally correct change.

This is [[Deepcoding]] encoded as directories: if the nearest pattern is house style, the next tokens copy house style.

#### Feature maps
An interesting idea that visualises the architecture of the codebase to the agent better and at the same time validates the whole structure by exposing it to use in a more understandable way. 
Feature maps is basically a way to put the list of features into a tree structure of the depth we need it to be. 

It's usually hard to explain the UI to the agent, and feature maps make it easier since we have a set of vocabulary that we can use that explains exactly what we mean. 
Also useful for user-reports so that the issue can be more easily map to a feature even if the report doesn't give enough context or detail.

# How to build on top of Dune?
## Contract — what an agent actually does
These are **predictable inputs** to the framework, not moral failings. Design for them.

A coding agent usually optimises for what fits in its context:
- copy the nearest working pattern
- edit the file already open
- choose the shortest path that compiles
- avoid deleting code whose callers are not visible
- follow the requested implementation even when it conflicts with a system invariant

If your repo rewards those five, you get organic architecture. If your repo makes the first four land on the house path and makes the fifth **fail the build**, you get Dune.

## Five rules

| #   | Rule                                                                           | What it blocks                                                                                         |
| --- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| 1   | **The conventional path requires fewer decisions than a shortcut.**            | Invented layouts, extra wrappers, “just this once” forks.                                              |
| 2   | **Forbidden dependencies fail mechanically.**                                  | Soft `AGENTS.md` “please don’t import X.” The compiler / cruiser / lint stops the line.                |
| 3   | **Every durable value has one obvious writer.**                                | Two features writing the same store, flag, or cache. Agents will both “fix” it.                        |
| 4   | **New product work adds isolated files rather than branches in shared roots.** | God files, shared switch statements, central registries that every feature edits.                      |
| 5   | **Exceptions are narrow, explicit, and reviewed as architecture changes.**     | A comment, a one-off `any`, a silent allowlist. Exceptions are PRs to the trellis, not to the feature. |

## Five nouns organise every app
*(Slide not included)*

### Process boundaries
Colocation of the ideas that work together and setting process boundaries between them is an important aspect of Dune framework that makes it so that it is less likely for the agent to make imports or create inefficiencies between these modules, because the tree structure of the app itself dictates the relationship between the modules.
*(Slide not included)*

### Single ownership
It is significantly easier for agents, and more safe for developers to design the features not to share a registry, so that multiple agents can work in parallel on different feature without thinking about overwriting the work of the other agent. 
*(Slide not included)*

*(Slide not included)*

## Four layers of force
Human review is the worst place to keep a convention.

| Layer | What                                            | Hardness                        |
| ----- | ----------------------------------------------- | ------------------------------- |
| 1     | Codebase structure                              | Hardest — you cannot violate it |
| 2     | CI / lint / compiler                            | Hard — the build stops          |
| 3     | Rules, skills, style guides, AI review (Bugbot) | Soft — forgotten                |
| 4     | A human saying “please don’t” on the PR         | **Worst**                       |
If you only have layer 3, junk is a matter of time. Style-guide-plus-review is obsolete at agent volume.

## How to build an architecture that's built for agents
1. Codebase - a well defined codebase that follows all the engineering best practices and is optimised for agents to understand it well.
	1. Strong guardrails and enforcements
	2. The way to build features is very conventional
	3. Encapsulation and feature colocation
	4. The shortest path, is the best path. Agents like to find the quickest way to solve the problem. So put it out there.
2. static analysis (lint/compiler/CI) - deterministic
3. skills - very soft way of enforcement
4. "style guide"

### Trigger
If you typed the same review comment twice, stop commenting. Encode it as a lint, type, test, generator, or directory that makes the other path not exist. That is `encode lessons in structure`. That is rule 5.
### Verification on the product repo
Architecture without eyes is still a human conveyor belt. Eyes: [feature-maps.md](https://github.com/Dahhrk/dark-factory/blob/main/docs/feature-maps.md).
```
/create-verification-skill
```

That must produce a **CLI** (`control-<app>`) plus `references/features/` — not markdown instructions alone. Public twin: [pstack-guide-pt1.md](https://github.com/Dahhrk/dark-factory/blob/main/docs/pstack-guide-pt1.md) and [poteto/verification-skill-example](https://github.com/poteto/verification-skill-example).

When the runtime cannot be driven headless (game client, engine mount APIs, etc.), `doctor` proves tree/shape/loader; the Feature Map proof bar is a **real** session. Do not invent a fake harness that cannot see the real statuses.

`/maintain-verification-skill` at least daily. This kitchen's `verify-factory` skill only proves the kitchen, not the product.

## How to build a framework based on Dune?
- 

# Sources
- [Dune](https://github.com/Dahhrk/dark-factory/blob/main/docs/dune-method.md)
- https://x.com/moelabs_dev/status/2102155660553044120
