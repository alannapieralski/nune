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
- `nune start <KEY>` marks a ticket run as active, creates `~/.nune/runs/<name>/<KEY>/` and records the current commit, which `check --changed` compares against. `nune stop [--keep-fixtures]` removes the run's fixtures and ends it. `nune active` exits 0 when a run is active, 1 when not.
- `nune check [--changed] [--only a,b]` runs the configured checks. With `--changed`, `{files}` in a command becomes the changed files under that check's `cwd`; a check with no relevant files is skipped as ok. It also runs the house rules on new lines. Without `--changed`, `{files}` becomes `.`.
- `nune stage <name>` marks the start of a stage. `nune times [KEY]` shows minutes per stage and the average over finished runs.
- `nune usage [KEY]` shows how many tickets used each command and flag, and which commands nobody used. Every command run during a ticket is noted in the run folder's `usage.jsonl`: names, exit code and time, never values. Work done without `nune` is not counted. Set `NUNE_USAGE=off` to leave a call out, as the Stop hook does.
- `nune page <name, /path or @fixture> [--full] [--widths 375,1280] [--baseline | --compare] [--steps file.yml] [--as user] [--mask "a,b"] [--tolerance 0.001] [--ac <id>]` reports status, console and page errors, failed requests, serious and critical axe violations, sideways overflow and a screenshot path per width. A width that fails is retried once; a pass on retry is marked `flaky`. With `--compare`, accessibility problems already in the baseline are counted in `axeKnown` and only new ones fail. Use the same widths, steps, user and mask for `--baseline` and `--compare`.

For Drupal sites (`container` must be set):

- `nune env` checks the site (a PHP fatal error in the response fails it), installed packages against `composer.lock`, Drupal boot, database updates, config drift and search indexes. `--fix` runs `updatedb`, `config:import`, `cache:rebuild` and `search-api:index`. The import discards config that is not exported.
- `nune seed [file]` creates the entities in `fixtures.yml` in the run folder, published. Another file is read from the current folder or the run folder. Seeding again removes the earlier fixtures, and says so. `nune unseed` removes them.
- `nune config --baseline` exports the active config before you start. `nune config` lists only what the run changed. `nune config --write` merges only those changes into the sync folder and leaves existing drift out.
- `nune drush <args>` runs drush in the container. It refuses site aliases and commands that run raw SQL or that drop, dump, sync or reinstall a database. Only the command is checked, not its arguments. Long output is cut to its end, and the full text is saved in the run folder. It is a guard rail, not a sandbox: `php:eval` and `php:script` can still run anything.
- Add `--pretty` to any command for short text instead of JSON.

Set `NUNE_HOME` to move the home folder from `~/.nune`.

## Config

`~/.nune/projects/<name>.yml`. The project is matched by the repository's top level (the main repository for worktrees) against `roots`.

Optional `<name>.md` beside it holds free-text notes on the project's quirks. The `/ticket` and `verify-site` skills read it; the CLI does not.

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
tolerance: 0.001                  # share of pixels that may differ in --compare
ignoreErrors: ["known message"]   # console, page and request errors that contain this text
container: "docker compose exec -T web"   # prefix for drush, "" to run on this machine
configSync: config/sync
exclude: [recipes/]               # changed files to leave out of checks
rules:                            # extra house rules, on new lines only
  - { name: no-comments, ext: [js, vue], pattern: "^\\s*//", message: "No comments by default." }
```

A check can also set `ext: [php]` to limit its files and `newLinesOnly: true` to ignore problems on lines the run did not touch.

## Fixtures

`~/.nune/runs/<name>/<KEY>/fixtures.yml`. `@name` refers to an earlier fixture; start a real value with `@@` for a literal `@`.

```yaml
text-slice:
  type: paragraph
  bundle: slice_text
  fields: { field_title: A slice }
long-title:
  type: node
  bundle: page
  fields: { title: A very long title, field_slices: ["@text-slice"] }
```

Open it with `nune page @long-title`. A `user` fixture works with `--as <name>`, by its fixture name or its username. Seeding fails if the site drops the user's roles.

## Steps

A YAML list, read from the current folder or the run folder. Each `expect` waits up to 5 seconds.

```yaml
- click: "#open"
- type: { into: "#q", text: dancing }
- press: Escape
- resize: [900, 600]
- wait: ".results"                # or milliseconds
- expect: { selector: "#q", value: dancing, focused: true }
- expect: { selector: "#cta", reachable: true }
- expect: { url: /search }
```

Also `hover`, `focus`, `scrollTo` and `select: { from, option }`. `expect` takes `visible`, `reachable`, `focused`, `text`, `value`, `count`, `attr` and `css` (computed values, e.g. `css: { font-size: "16px" }`). Prefer `reachable` to `visible`: it fails when the element is outside the viewport, clipped or covered. Selectors are Playwright selectors.

## Guardrails

Local hosts only (`localhost`, `127.0.0.1`, `::1`, `*.localhost`, `*.ddev.site`, `*.test`). Common analytics hosts are blocked, and non-GET requests to non-local hosts are aborted. `.env`, `settings.local.php` and database dumps are never read. Checks time out at 300 s and each page width at 60 s. Output lives under `~/.nune/runs/`, never in the repository.

## Exit codes

0 ok, 1 something failed, 2 usage or config error, 3 site not reachable, 4 refused by a guardrail.

## Develop

```sh
npm run lint        # nune's own code rules: short files and functions, shallow nesting, no `any`
npm run typecheck
npm test            # builds the CLI, then runs it against temporary projects and local pages
```

Tests use two seams: the built CLI (arguments in, JSON and exit code out) and pure functions called directly. Drush is a fake script; no Drupal site is needed.

Page checks block analytics, and stop the page sending data or opening sockets to another host. A socket opened inside a web worker is not caught.
