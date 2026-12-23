---
name: verify-site
description: Use for verifying a ticket's acceptance criteria on the local site with nune. Runs nune checks and pages, or your own script when it proves more, at the depth merge danger sets, and reports PASS, ISSUES or BLOCKED with evidence.
---

# verify-site

Proves acceptance criteria on the local site. Reach for the `nune` CLI first: one call covers status, errors, accessibility, overflow and screenshots. It is a shortcut, not the only proof. `nune` measures, you judge. Every command prints one JSON object (`ok`, `summary`, `results`, `next`) and sets an exit code: 0 passed, 1 failed, 2 usage or config, 3 site not reachable, 4 refused by a guardrail.

Open a todo list with one entry per phase. Inputs: the approved criteria (each with its proposed proof), the merge danger level, and the affected pages from the brief.

## Rules

- Never claim a pass without evidence someone can rerun or look at. No evidence means unverified.
- When `nune` cannot express a check (double-click, drag, upload, several tabs), or your own script would prove it better, use that: a Playwright script, a project test, or a browser tool. It counts the same as a `nune` result. Do not bend a check to fit `nune`.
- Keep such a script in the run folder, on the local site only. Record its command and result in the evidence, and in one line what `nune` lacked.
- Never start, stop or rebuild containers or servers. If the site is down, tell the user.
- Never run `nune env --fix` without the user's yes. It discards config that is not exported.
- Look at a screenshot whenever looking tells you more than the JSON: any visible change, a failed check, or a `--compare` difference. Skip it when nothing visible changed.
- Read the JSON `summary` and `next` first. Do not paste full output into chat.
- A page check that passes only on retry is `flaky`. Report it as ISSUES, never as clean.

## 1. Preflight

If `~/.nune/projects/<project>.md` exists (`<project>` is the `name` in the matching `.yml`), read it first and follow it: it holds the user's notes on this project's quirks.

On a Drupal site run `nune env` first. Report anything not ready: an empty search index or unimported config makes later results meaningless.

Run `nune page <first affected page>`. If no page shows the change, write `fixtures.yml` in the run folder, run `nune seed`, and use `@name` as the page. The format is in `references/steps-and-fixtures.md`.
- Exit 3: stop. Tell the user the site is not reachable and what to start (the base URL is in the error). Do not start anything.
- Exit 2: config problem. Report BLOCKED with the `summary` text (usually `nune init` or a missing page name).
- Exit 4: a guardrail refused the URL. Report BLOCKED. Never work around it.

Done when: one page loads, or you have told the user what to start.

## 2. Baseline (Moderate or High only)

Skip this phase for Minimal and Low. It must run before any code changes. If implementation has already started, say so and treat `--compare` as unavailable.

Run `nune page <page> --baseline --full` for each affected page. Use the same widths, steps, user and mask later with `--compare`. Mask moving areas such as `canvas` with `--mask`.

Done when: every affected page reports a saved baseline.

## 3. Prove each criterion

Pick the cheapest proof that settles the criterion. Add `--ac <id>` so results are tagged.

| Criterion is about | Start with |
| --- | --- |
| Code health, no regressions | `nune check` |
| Page loads, no console errors or failed requests | `nune page <page> --ac <id>` |
| Accessibility (contrast, labels, focus) | `nune page <page> --ac <id>`, read the `axe` list |
| Layout, overflow, responsive | `nune page <page> --full --ac <id>` |
| Clicking, typing, keyboard, focus, opening and closing | `nune page <page> --steps <file> --ac <id>` |
| What a logged-in user or role sees | `nune page <page> --as <user> --ac <id>` |
| Long, empty or unusual content | A fixture for each, then `nune page @name --full --ac <id>` |
| Config, fields and displays | `nune config` |
| Visual change must or must not happen | `nune page <page> --compare --ac <id>` |
| Anything these cannot express | Your own script, a project test or a browser tool |

Mark a criterion `needs-human` with a one-line reason when a browser cannot check it: email, third-party services, real devices and screen readers, exact design match, anything subjective.

Writing a steps file:

- Save it in the run folder. The format is in `references/steps-and-fixtures.md`.
- Use `reachable: true`, not `visible: true`, for anything the user must click. A link clipped by its container still counts as visible.
- Wait for the state you need before you act on it, such as the results list before Escape.
- For anything that opens, cover: open, use, Escape, where focus goes, a short viewport such as `[1280, 600]`, and a resize while open.

FE package without a demo page: run `nune check`, and the package's own tests for behaviour. A browser criterion neither can prove is needs-human, reason "no demo page".

Done when: every criterion has evidence or a needs-human reason.

## 4. Depth by merge danger

| Merge danger | Run |
| --- | --- |
| Minimal | `nune check` only |
| Low | Plus `nune page` on the one affected page, default widths |
| Moderate | Plus `nune page --compare --full` on every page that shows the changed components. Baseline first. Steps for every changed interaction |
| High | Plus steps at mobile and desktop widths for every journey through the change, and a written test plan for Gate 2 |

For an XS ticket with Minimal merge danger, one piece of evidence per criterion is enough: a `nune page` screenshot for anything visible, otherwise one check or test result. Skip the baseline unless something needs comparing.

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
AC4 needs-human  confirmation email, sent by a third party
```

PASS needs passing evidence: a nune result, or the command and result of your own script or test. ISSUES needs the failing check and a path. BLOCKED needs the exit code or reason. End with a count of each and anything unverified.

Done when: every criterion has a line and none is PASS without evidence.
