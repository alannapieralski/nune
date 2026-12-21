---
name: principle-attack-the-premise
description: Use when two or more fixes that share one assumption have failed the same check. Write the assumption down and test it directly before writing another fix.
---

# Attack the Premise

When two fixes built on the same assumption fail, suspect the assumption, not the fixes.

1. Write the premise down: the one sentence every failed fix took for granted.
2. Find an observation that would come out differently if the premise were false, and make it. Run the command, read the real value, look at the page.
3. If the evidence contradicts the premise, look for what the failures share that it did not predict. Change that. Do not add a mechanism that cleans up after it.
4. Do not start the next fix until the premise is written and tested.

In `/ticket`, this is also the stop rule: after two failed fixes on one assumption, test the assumption, then continue or stop and report.
