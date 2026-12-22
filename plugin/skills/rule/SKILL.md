---
name: rule
description: This skill should be used when the user runs "/nune:rule", asks to "add this as a rule", "make this a nune rule", "enforce this from now on", or says a rule that already exists was not followed. Places the rule in the hardest enforcement layer that can hold it, and proves it works.
argument-hint: "<what should be done differently>"
---

# /nune:rule

Turn one correction into one enforced rule. Text after the command is the correction. With none, take it from the last thing the user corrected in this conversation, and say which.

The order of preference is in `references/enforcement-layers.md`: codebase structure, then static checks, then written guidance, then a person in review. Read it before step 3. Never pick a softer layer without saying why each harder one cannot hold the rule.

Open a todo list with one entry per step.

## 1. State it

Write the rule as one sentence with a bad and a good example, taken from the real code where possible. Ask only if the two examples could be read more than one way.

Done when: a reader could sort new code into bad or good.

## 2. Find an existing rule

Search the project's lint and phpcs configs, `rules` and `checks` in `~/.nune/projects/<project>.yml`, the built-in `TWIG_HOUSE_RULES` in the nune repository's `cli/src/stacks/drupal/house_rules/twig_rules.ts`, `~/.nune/projects/<project>.md`, the project and user `CLAUDE.md`, the `numiko-*-standards` skills, this plugin's skills and agents, and `~/.nune/rules.md`.

If one already covers it, do not add a second. Read `references/failed-rule.md` and find why it did not work. Change nothing yet: the fix goes through steps 3 to 6.

Done when: the existing rule is quoted with its path, or the places searched are listed.

## 3. Choose the layer

Go down the layers and stop at the first that can hold the rule. Then present, and wait for a yes:

- the rule sentence and examples
- the layer and exact file
- why each harder layer was ruled out, one line each
- who it reaches and when: this machine, this repository, or everyone after a release

Done when: the user has approved the destination.

## 4. Write it

A person-in-review rule writes nothing: skip to step 6. Edit the source checkout of the marketplace or plugin, never the installed copy under `~/.claude/plugins`.

Make the smallest edit in the chosen place, in that file's own style. Check `git status` there first and leave other people's uncommitted edits alone. Do not commit or push. A change to a project repository needs the company's approval, so say so rather than assuming it.

Done when: the diff holds this rule and nothing else.

## 5. Prove it

The bad example must fail and the good one pass, on the path the rule will really run. Read `references/proof.md` and follow the part for the chosen layer. A rule that is not yet live, such as an unreleased marketplace, is tested from its source file and reported as not live.

Never call a written rule added before this passes.

## 6. Log it

Append to `~/.nune/rules.md`: date, rule sentence, layer, file, proof result, live or not. For a repeat failure, add the cause to the same entry.

Done when: the log has the entry and the user has the result in two or three lines.
