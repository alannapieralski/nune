---
name: verify-site
description: Use for verifying a ticket's acceptance criteria on the local site with nune. Runs the right nune checks and pages per criterion at the depth merge danger sets, and reports PASS, ISSUES or BLOCKED with evidence.
---

# verify-site

Proves acceptance criteria on the local site with the `nune` CLI. `nune` measures, you judge. Every command prints one JSON object (`ok`, `summary`, `results`, `next`) and sets an exit code: 0 passed, 1 failed, 2 usage or config, 3 site not reachable, 4 refused by a guardrail.

Open a todo list with one entry per phase. Inputs: the approved criteria (each with its proposed proof), the merge danger level, and the affected pages from the brief.

## Rules

- Never claim a pass without a `nune` result behind it. No result means unverified.
- Never start, stop or rebuild containers or servers. If the site is down, tell the user.
- Never open a screenshot unless its check failed or `--compare` found a change.
- Read the JSON `summary` and `next` first. Do not paste full output into chat.
- A page check that passes only on retry is `flaky`. Report it as ISSUES, never as clean.

## 1. Preflight

Run `nune page <first affected page>`.
- Exit 3: stop. Tell the user the site is not reachable and what to start (the base URL is in the error). Do not start anything.
- Exit 2: config problem. Report BLOCKED with the `summary` text (usually `nune init` or a missing page name).
- Exit 4: a guardrail refused the URL. Report BLOCKED. Never work around it.

Done when: one page loads, or you have told the user what to start.

## 2. Baseline (Moderate or High only)

Skip this phase for Minimal and Low. It must run before any code changes. If implementation has already started, say so and treat `--compare` as unavailable.

Run `nune page <page> --baseline` for each affected page (`--full` too for High).

Done when: every affected page reports a saved baseline.

## 3. Prove each criterion

Pick the cheapest proof that settles the criterion. Add `--ac <id>` so results are tagged.

| Criterion is about | Command |
| --- | --- |
| Code health, no regressions | `nune check` |
| Page loads, no console errors or failed requests | `nune page <page> --ac <id>` |
| Accessibility (contrast, labels, focus) | `nune page <page> --ac <id>`, read the `axe` list |
| Layout, overflow, responsive | `nune page <page> --full --ac <id>` |
| Visual change must or must not happen | `nune page <page> --compare --ac <id>` |

Mark a criterion `needs-human` with a one-line reason when a browser cannot check it: logged-in states, multi-step behaviour, email, third-party services, exact design match, anything subjective. Phase 1 has no login or journey commands, so those are always needs-human.

FE package without a demo page: run `nune check` only. Every browser criterion is needs-human, reason "no demo page".

Done when: every criterion has a nune result or a needs-human reason.

## 4. Depth by merge danger

| Merge danger | Run |
| --- | --- |
| Minimal | `nune check` only |
| Low | Plus `nune page` on the one affected page, default widths |
| Moderate | Plus `nune page --full` on every page that shows the changed components. Baseline first |
| High | Plus `--baseline` before the change and `--compare` after, and a written test plan for Gate 2 |

See `references/reading-results.md` for how to read the fields and what counts as a failure.

Done when: the commands for the level have all run.

## 5. Investigate failures

For each failed check or `--compare` change, open the screenshot path from the result and look. Decide: real fault, intended change, or flaky. A real fault is ISSUES with the file or selector if known. An intended change is PASS, noting the diff. Do not fix code in this skill. Return the issues to the caller.

Done when: every failure is classed.

## 6. Report

One line per criterion in chat:

```
AC1 PASS    nune page /listing --full: status 200, no console errors, axe clean at 375 and 1280
AC2 ISSUES  /listing 375: overflowX true. screenshot ~/.nune/runs/site/PROJ-1/listing-375.png
AC3 BLOCKED nune page exit 3, site not reachable
AC4 needs-human  logged-in view, no login support yet
```

PASS needs a passing nune result. ISSUES needs the failing check and a path. BLOCKED needs the exit code or reason. End with a count of each and anything unverified.

Done when: every criterion has a line and none is PASS without evidence.
