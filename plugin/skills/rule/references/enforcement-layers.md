# Enforcement layers

From the Nune framework doc. Rules go in the hardest layer that can hold them. The layers run from hard to soft, and a human comment on a pull request is the worst place to keep a rule.

| Layer | Holds the rule by | Strength |
| --- | --- | --- |
| 1. Codebase structure | Making the wrong thing hard to write | Hardest |
| 2. Static checks | Failing a run | Hard |
| 3. Guidance | An agent reading and following it | Soft |
| 4. A person in review | Someone noticing | Weakest |

## 1. Codebase structure

Component folders, `component.yml` prop schemas, design tokens, a shared helper or component that replaces the pattern.

On Numiko's Drupal sites this is usually ruled out: meaningful structural change needs company approval. Still ask the question. If it would work but is not approved, note it as an idea in the log and use the next layer.

## 2. Static checks

In order of preference:

| Option | Where | Reaches |
| --- | --- | --- |
| Existing linter rule, in the project config | ESLint, phpcs, Twig lint config in the repository | Everyone on the project. Needs approval |
| Existing linter rule, run by nune | The check's `cmd` in `~/.nune/projects/<project>.yml`, such as `--rule 'curly: error'` | This machine |
| Pattern rule | `rules` in the same file: `name`, `ext`, `pattern`, `message` | This machine |
| Built-in house rule | `TWIG_HOUSE_RULES` in the nune repository's `cli/src/stacks/drupal/house_rules/twig_rules.ts` | Every nune user on Drupal, after a CLI build. No project change |

Prefer a real linter rule to a regex: it parses the code, so it misses less. Use a pattern only for what no linter covers. Set `newLinesOnly: true` on a check so old code does not fail, and count the old cases down separately. A Stop hook runs `nune check` during a ticket run, so a failing check blocks finishing.

## 3. Guidance

For judgement calls a tool cannot test.

| Scope | Where |
| --- | --- |
| All Numiko front-end work | The matching `numiko-*-standards` skill in `numiko-frontend-marketplace`. Live after a release |
| How nune itself behaves | The skill, reference or agent file in this plugin |
| One site's quirk | `~/.nune/projects/<project>.md` |
| One person's preference | Their user `CLAUDE.md`, only if they ask for that file |

A rule is one direct sentence in the section where the reader will be when it applies, with an example when the words alone could be read two ways.

## 4. A person in review

Taste that cannot be written down. Write no rule. Log it as person only, so a pattern shows if it keeps coming back.
