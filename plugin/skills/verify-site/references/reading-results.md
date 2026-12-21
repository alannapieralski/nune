# Reading nune results

## nune page, per width

- `status`: anything other than 2xx or 3xx is a failure.
- `console`: any error entry is a failure. Warnings are noted only.
- `failedRequests`: any entry is a failure (missing asset, 4xx, 5xx).
- `axe`: list of `{id, impact, count, help}`. Serious and critical only are reported. Any entry is a failure.
- `overflowX`: true means sideways scroll at that width. Failure.
- `flaky`: passed only on the retry. Report as ISSUES.
- `diff`: with `--compare`. `changed` true means more than 0.1% of pixels differ (`changedRatio`). Open `diffImage` and decide if the change was intended.
- `screenshot`: path only. Open it only for a failure or a change.

## nune check

Each entry has `name`, `ok`, `skipped`, `exitCode`, `errors` (file, line, rule, message). `skipped` is not a pass: report it as unverified. `--changed` limits checks to changed files. `--only a,b` runs named checks.

## Exit codes

0 passed, 1 failed, 2 usage or config error, 3 site not reachable, 4 refused by a guardrail (non-local URL).

## Output limits

Output is capped at 4 KB. If `truncated` is true, read the file at `fullReport` rather than rerunning.
