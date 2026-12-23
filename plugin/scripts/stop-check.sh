#!/usr/bin/env bash
# Stop hook: while a nune ticket run is active, block stopping if `nune check --changed` fails.
# Exit 2 keeps Claude working. Any config or site problem only warns and exits 0.

input="$(cat)"

if command -v node >/dev/null 2>&1; then
  active="$(printf '%s' "$input" | node -e '
    let s = "";
    process.stdin.on("data", d => s += d).on("end", () => {
      try { process.stdout.write(JSON.parse(s).stop_hook_active === true ? "true" : "false"); }
      catch (e) { process.stdout.write("false"); }
    });' 2>/dev/null)"
  [ "$active" = "true" ] && exit 0
fi

# Keeps this hook out of `nune usage`, which counts what Claude chose to run.
export NUNE_USAGE=off

command -v nune >/dev/null 2>&1 || exit 0
nune active >/dev/null 2>&1 || exit 0

out="$(nune check --changed 2>/dev/null)"
code=$?

case "$code" in
  0) exit 0 ;;
  1)
    printf '%s' "$out" | node -e '
      let s = "";
      process.stdin.on("data", d => s += d).on("end", () => {
        let r;
        try { r = JSON.parse(s); } catch (e) { r = null; }
        const lines = [];
        if (!r) {
          lines.push("nune check --changed failed. Run it and fix the failures before finishing.");
        } else {
          lines.push(r.summary || "nune check --changed failed.");
          for (const c of (r.results || [])) {
            if (c.ok || c.skipped) continue;
            lines.push("FAIL " + c.name);
            for (const e of (c.errors || []).slice(0, 5)) {
              const loc = e.file ? e.file + (e.line ? ":" + e.line : "") : "";
              lines.push("  " + [loc, e.rule, e.message].filter(Boolean).join(" "));
            }
          }
          lines.push("Fix these, then finish. Rerun: nune check --changed");
        }
        process.stderr.write(lines.join("\n") + "\n");
      });'
    exit 2
    ;;
  *)
    echo "nune check could not run (exit $code); not blocking. Run 'nune check' to see why." >&2
    exit 0
    ;;
esac
