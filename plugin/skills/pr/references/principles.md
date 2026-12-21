# Principles

What belongs in a PR description, what does not, and how much to write.

## The reader test

A reviewer who has never seen this project will read the diff. The code tells them what changed, how, and which files moved. Do not repeat that.

The description covers what the code cannot say:

- why the work was needed
- where the change stops
- anything done for the first time
- side work that was necessary but not asked for
- decisions that look wrong but are deliberate

If a bullet makes a reader think "I can see that in the diff", cut it.

## Source priority

Each source fills gaps the one above leaves. None replaces the others.

1. What the user said in the prompt. Decide deliberately what goes in the description, what goes in the notes and what is left out. Tell them what you left out.
2. The conversation, which holds the real reasoning and the dead ends.
3. Commit messages. In a fresh session these are the main source.
4. The diff.
5. The ticket, including acceptance criteria. Never invent rationale you were not given.

The final `git diff <base>...HEAD` decides what goes in. If a change is not in it, it stays out, however prominent a commit message makes it.

## Length follows merge danger

Length is set by merge danger level (see `template.md`), not by effort. A three day PR that changes one thing in a familiar way is still short. Never pad a small PR. A three-bullet description on a small change is a good description.

A big diff from generated files, reformatting or one small change repeated is a simple PR. Say so and keep it short.

Between two options, choose the smaller. It is easier to answer a follow-up than to read past padding.

## What, not how

Every sentence says what changed and, where not obvious, why. Never how: no mechanisms, selectors, specificity, step-by-step logic or the name of the function that did it. That lives in the code and commit messages.

Sentences are short and plain. A beat or bullet is one sentence, not a chain of clauses joined by colons or semicolons. Bullets are 20 words or fewer. A bullet that needs more has picked up an implementation detail.

## Shape limits

- Intro of three beats at most, at every level. Beat one is what this PR delivers. Beat two is why, if not obvious. Beat three is the scope boundary, if the diff looks wider than the ticket.
- Bullets grouped by intent, not by file or folder. Good: Redesign, Typography. Bad: SCSS changes, Config.
- No file-by-file walkthrough.
- No `###` headings. Bold group names, `##` for sections.
- No heading with a single bullet. Merge it or promote it into the intro.
- No testing line that only says "tested locally". Use the evidence table.
- No restating the ticket title in longer words.

## What earns a place

- The reason the work happened, in one clause.
- Anything done for the first time. Precedent gets more scrutiny than instances.
- Necessary work the ticket did not ask for. Left unexplained, it reads as scope creep.
- The boundary of the change, and how it was established, when shared or global code is touched.
- Deliberate decisions that look wrong. If you predict the comment, pre-empt it.

## Accuracy

A confidently wrong description costs more review time than none.

- Check every claim against the diff. If the user's account and the diff differ, describe the diff and say why you differed.
- Never invent intent. Where the reason is not captured, say what the code does and that the reasoning is not recorded.
- Behaviour the diff cannot show, such as manual QA or visual regression checks, is credited to the author, not asserted as fact.
- Each acceptance criterion is Pass, Fail or Not verified. Pass needs an artefact: a screenshot, test output or a run result. No artefact means Not verified.

## Inline review notes

A separate output: comments the author pastes onto specific lines. Write one only where the code is hard to review:

- it introduces something new to the codebase
- it is a workaround and the obvious approach does not work, with why not
- it looks like a mistake but is deliberate
- it removes or renames something and the evidence that this is safe lives outside the diff
- it is knowingly incomplete, with a follow-up to come

Carry the why, never the mechanism. One to three short sentences, anchored to a file and line, in the author's voice. If nothing qualifies, say so. Caps: none for Minimal, 3 for Low and Moderate, 5 for High. They are never posted without their own yes.

## Safety

Never read `.env` or credential files. Strip tokens, keys and personal data from anything printed. Flag any screenshot that may show real user data.

## Tone

Plain and direct. Present tense for what the code now does, past tense for what was done to it. No selling, no apologising for size. The reader is competent and short of time.
