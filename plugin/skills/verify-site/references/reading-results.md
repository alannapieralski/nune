# Reading nune results

## nune page, per width

- `status`: anything other than 2xx or 3xx is a failure.
- `steps`: `{passed, total, failed}`. `failed` names the step and why. Later steps did not run, so they are unverified. The screenshot shows the page at that point.
- `consoleErrors`, `pageErrors`: any error entry is a failure. Warnings are noted only.
- `failedRequests`: any entry is a failure (missing asset, 4xx, 5xx).
- `axe`: list of `{id, impact, count, help}`. Serious and critical only are reported. Any entry is a failure. With `--compare`, only problems that are not in the baseline are listed, and `axeKnown` counts the rest.
- `ignored`: errors skipped because the project config lists them.
- `overflowX`: true means sideways scroll at that width. Failure.
- `flaky`: passed only on the retry. Report as ISSUES.
- `changed`: with `--compare`. True means more pixels differ than the tolerance allows (`changedRatio`, 0.1% unless set). Open `diffImage` and decide if the change was intended.
- `screenshot`: path only. Open it for any visible change, a failure or a difference.
- With `--baseline`, `ok` only means the page loaded. The summary names the widths that already have problems: they were there before your change.

## nune check

Each entry has `name`, `ok`, `skipped`, `exitCode`, `errors` (file, line, rule, message). `skipped` means no relevant file changed, and the summary names those checks. "Nothing was checked" is not a pass: report it as unverified. With `newLinesOnly`, `output` says how many problems were already there. `--changed` limits checks to changed files. `--only a,b` runs named checks.

## Exit codes

0 passed, 1 failed, 2 usage or config error, 3 site not reachable, 4 refused by a guardrail (non-local URL).

## Output limits

Output is capped at 4 KB. If `truncated` is true, read the file at `fullReport` rather than rerunning.
