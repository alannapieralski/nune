# Proving a rule

## Static check

nune's rules only read changed and untracked files inside the repository.

1. Put the bad example in a temporary untracked file inside the repository, with the right extension.
2. Run `nune check --changed --only <check>` (`house-rules` for pattern and house rules). It must fail and name the new rule.
3. Replace it with the good example. It must pass.
4. Delete the file and confirm with `git status`.

## Guidance

A fresh agent given both examples side by side can tell them apart without any rule. Instead:

1. Give a fresh agent an ordinary task that invites the bad pattern, without the rule. It must produce the bad pattern. If it does not, the task proves nothing: change it.
2. Give another fresh agent the same task with the standards file or skill that holds the rule. It must produce the good pattern.

For a "Never loaded" or "Buried" failure, do not hand over the file. Run the task the way the real work runs, so the agent has to load the rule itself.

## Codebase structure

Write the bad pattern against the new structure and show what stops it: a type error, a schema or build failure. Then show the good one works. Remove the scratch code.
