# nune

A small CLI that lets an agent prove its work on a local site. It runs your project checks, audits pages in Chromium and compares screenshots, and always prints one JSON object (capped at 4 KB).

## Install

```sh
npm install && npm run build && npm install -g .
npx playwright install chromium     # or: export NUNE_CHROME_PATH=/path/to/chrome
```

Browser order: `NUNE_CHROME_PATH` or `browserPath` in config, then Playwright's own Chromium, then the system Chrome channel. Node 20 or later.

## Commands

- `nune init [--name <n>] [--force]` writes a starter config for the current repository.
- `nune start <KEY>` marks a ticket run as active and creates `~/.nune/runs/<name>/<KEY>/`. `nune stop` ends it. `nune active` exits 0 when a run is active, 1 when not.
- `nune check [--changed] [--only a,b]` runs the configured checks. With `--changed`, `{files}` in a command becomes the changed files under that check's `cwd`; a check with no relevant files is skipped as ok. Without `--changed`, `{files}` becomes `.`.
- `nune page <name-or-path> [--full] [--widths 375,1280] [--baseline | --compare] [--ac <id>]` reports status, console and page errors, failed requests, serious and critical axe violations, sideways overflow and a screenshot path per width. A width that fails is retried once; a pass on retry is marked `flaky`.
- Add `--pretty` to any command for short text instead of JSON.

Set `NUNE_HOME` to move the home folder from `~/.nune`.

## Config

`~/.nune/projects/<name>.yml`. The project is matched by the repository's top level (the main repository for worktrees) against `roots`.

```yaml
name: sitekit
roots: [~/Developer/sitekit-4.1]
type: drupal                      # drupal | vue-app | npm-package
baseUrl: https://localhost:8081
ignoreHttpsErrors: true           # local self-signed certificate only
browserPath: /usr/bin/google-chrome   # optional
checks:
  eslint: { cmd: "npx eslint {files}", cwd: "docroot/themes/custom/numiko/framework" }
  build:  { cmd: "npm run build", cwd: "docroot/themes/custom/numiko", timeout: 240 }
widths: { default: [375, 1280], full: [375, 768, 1024, 1280, 1440] }
pages:
  home: /
mask: [".cookie-banner", "iframe"]
```

## Guardrails

Local hosts only (`localhost`, `127.0.0.1`, `::1`, `*.localhost`, `*.ddev.site`, `*.test`). Common analytics hosts are blocked, and non-GET requests to non-local hosts are aborted. `.env`, `settings.local.php` and database dumps are never read. Checks time out at 300 s and each page width at 60 s. Output lives under `~/.nune/runs/`, never in the repository.

## Exit codes

0 ok, 1 something failed, 2 usage or config error, 3 site not reachable, 4 refused by a guardrail.
