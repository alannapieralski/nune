# Back-end work on a Drupal ticket

Read this when the ticket changes PHP, config, fields, migrations or an API. Prefer `nune drush`: it finds the container and refuses commands that would destroy the database. Call drush in the container yourself when `nune drush` cannot do the job, such as piped input. Never use that to run a command `nune drush` refused, unless the user says yes.

## Config

1. Run `nune config --baseline` before you change any config.
2. Make the change through Drupal: entity APIs in a script, or the admin UI. Never write config YAML by hand. For a script: `nune drush php:eval '<code>'`.
3. Run `nune config`. It lists only what this run changed, and leaves out drift that was already there.
4. Run `nune config --write`, then read `git diff` on the sync folder. A `conflict` needs a merge by hand.

- Adding a field also adds it as hidden to the bundle's other displays. Keep those files: they belong to the change.
- Saving a config entity recalculates its dependencies. Check that no dependency the ticket did not touch has gone.
- A module's `config/install` copy is not updated by an export. Change it too.

## Code

- A render-array cache tag on a teaser does not reach a cached JSON response. Invalidate the tag that response carries.
- A route that returns different results per user needs the `user` cache context.
- Changing a migration's source fields can re-save every row on the next import. Say so at Gate 1 and Gate 2.
- After an index change, run `nune drush search-api:index`.

## Data safety

Gate 1 names every update hook, delete or bulk re-save and what it does to existing content. `nune env --fix` imports config and discards anything not exported: ask the user first.

## Proof

Run the module's tests in the container, with a new test for new behaviour. Check rendered output with a fixture and `nune page @name`. On a moderated site, `setUnpublished()` is undone by the workflow: set `moderation_state` instead.
