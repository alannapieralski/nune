# Demo page

At Gate 2, when the change can be seen on a page, offer a demo page for the user to try by hand. Build it only if they say yes.

1. Write `demo.yml` in the run folder (format: `../../verify-site/references/steps-and-fixtures.md`): one published page with the component filled as an editor would fill it. Use every optional field, more than one of anything repeatable, a long value, a link and an image where the component takes them.
2. Run `nune seed demo.yml`. It replaces the test fixtures.
3. Run `nune page` on it once, then give the user the link.
4. End the run with `nune stop --keep-fixtures`, and say how to remove the page later: `nune start <KEY>`, `nune unseed`, `nune stop`.
