# A rule that exists and did not work

Find the cause before editing. Check in this order, and show the evidence for the one you pick.

| Cause | How to tell | Fix |
| --- | --- | --- |
| Not live | The installed copy under `~/.claude/plugins` lacks the rule, or the version is older than the source | Release or update. Do not reword |
| Not covering | The check skips the file: extension, `exclude`, `newLinesOnly`, or it was never run | Fix the scope, then rerun on the missed code |
| Missed the variant | The check ran on the file and passed the code anyway | Widen the pattern or rule option, and add the variant to the examples |
| Never loaded | The agent that wrote the code did not read the file. Look for the read or skill load in the run | Load it at the step that writes code, or move the rule to where that step already reads |
| Buried | It was loaded, but sits deep in a long file or in a large context | Move it to the section it belongs to, cut duplicates, or move detail to a reference loaded on demand |
| Unclear | A fresh agent given only the file does not flag the bad example | Rewrite as one direct sentence with an example |
| Contradicted | Another rule or the surrounding code says otherwise | Keep one, remove the other, and tell the user which won |

Whatever the cause, ask whether the rule can move one layer harder. A rule that has failed once as guidance is a strong candidate for a check.

Prove the fix on the code that slipped through, using `proof.md`.
