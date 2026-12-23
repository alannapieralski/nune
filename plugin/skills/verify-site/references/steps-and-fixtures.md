# Steps and fixtures

Both files live in the run folder that `nune start` returns, never in the repository.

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

`nune seed <file>` reads another file, from the current folder or the run folder. Each `nune seed` removes what the last one created, so keep everything you need at once in one file.

Open it with `nune page @long-title`. A `user` fixture works with `--as <name>`, by its fixture name or its username. Seeding fails if the site drops the user's roles: with the Personas module, set `personas: [administrator]` instead of `roles`.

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
- expect: { selector: ".note", css: { font-size: "16px", color: "rgb(214, 251, 255)" } }
```

Also `hover`, `focus`, `scrollTo` and `select: { from, option }`. `expect` takes `visible`, `reachable`, `focused`, `text`, `value`, `count`, `attr` and `css`. `css` compares computed values, so write colours as `rgb()` and sizes in px, and add a `resize` step per breakpoint. Take the expected values from the design or the criterion, never from the page. Prefer `reachable` to `visible`: it fails when the element is outside the viewport, clipped or covered. Selectors are Playwright selectors.
