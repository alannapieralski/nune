# Template

The output shape. Merge danger sets which sections appear and the line cap. Judge the level from the final diff and `nune:estimate --diff`, not from effort or line count. Between two levels, never choose the lower to look safer.

## Sections by level

| Level | Sections | Line cap |
|---|---|---|
| Minimal | Summary, one-line Merge danger, Evidence if any | 25 |
| Low | Plus the Evidence table and a short How to test | 50 |
| Moderate | Plus pages, breakpoints and browsers tested, Risks and hard to undo, and a State chart on GitHub if the flow changed | 90 |
| High | Plus rollback steps, what is hard to undo, and a "needs thorough review" note | 140 |

The cap counts description lines, not the chat-only extras. Over the cap, cut words. Do not raise the level.

## Output

```markdown
# <TICKET-REF> <Short title, sentence case>

<Up to three beats on what and why, then grouped bullets or the smallest visual that makes the point.>

## Merge danger
Level: <Minimal | Low | Moderate | High> (estimate said <X>; reason if changed)
Door: <one-way | two-way>. <What rolling back involves.>
Blast radius: <one word>. <Pages, components or sites affected.>

## Evidence
| Criterion | Result | Evidence |
|---|---|---|
| AC1 <short> | Pass | screenshot: ac1-1280.png |
| AC2 <short> | Not verified | <reason> |

## State chart
## How to test
## Risks and hard to undo
## Out of scope
```

## When each section appears

- **Title.** Ticket reference, then a short sentence-case summary. It doubles as the suggested PR title. Name both parts if the PR does two things.
- **Intro.** Always. Three beats at most.
- **Merge danger.** Always. At Minimal, one line: `Merge danger: Minimal. Two-way door, <one word> blast radius.`
- **Evidence.** One row per acceptance criterion, none merged or missing. Omit at Minimal only if the ticket has no criteria. Result is Pass, Fail or Not verified. Pass needs an artefact. Use file names, not full paths, in the table.
- **State chart.** GitHub only, Moderate and above, only when UI states or transitions change. A `stateDiagram-v2` Mermaid block with the states and the transitions that changed. Bitbucket never gets this section.
- **How to test.** Low and above. A few numbered steps a colleague can follow, with the URL or command and the expected result. Moderate and High add pages, breakpoints and browsers tested, credited to the author or to the evidence.
- **Risks and hard to undo.** Moderate and above. What could break, who is affected, and anything one-way (data migrations, removed fields, published content). High adds rollback steps and a line: "Needs thorough review."
- **Out of scope.** Only if the diff could suggest otherwise.

## Size note

Printed in chat, not in the description. Meaningful lines excluding lockfiles, `dist/`, bundles, generated files and pure reformatting. 101 to 250: one line. Over 250: warn that review will take more than an hour and suggest a split by responsibility.

## Chat only, under the description

```markdown
# Screenshots to attach
- AC1 <short>: /full/path/to/ac1-1280.png
- AC3 <short>: /full/path/to/ac3-mobile.png (may show real user data)
```

For High, also draft a QA test plan: numbered steps, environment, test data to use, expected result for each, and what to check for regressions in the blast radius. It is never posted anywhere.

```markdown
# Inline comments (paste onto the relevant lines)

**`<path/to/file>`**
> <One to three sentences, in the author's voice, on what the code cannot show.>
```

Close with one or two lines on judgement calls.

## Worked intro

> This PR delivers the first step of the learning resources redesign: a new hero, palette and font.
>
> It also cleans up inconsistent theming underneath, since several components could not be fixed by colour alone.
>
> Everything is scoped to the learning section. A few shared files are touched, but nothing changes visually elsewhere.
