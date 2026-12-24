## Why

The `rerun` job of pull request #84 failed on 2026-12-24. One test of 58 tasks failed, `SCN-LOOP-037-6` in `tests/lanes/worktrees.test.ts`. The log does not say why.

- The report of a mismatch prints the last 20 lines (REQ-VER-007). Bun prints the error above the `(fail)` line, in the middle of the output. It repeats only the name of the test at the end.
- About 290 runs of the same test on another machine passed. So the log of the red run is the only record of the cause, and the report cut it.
- The test guards the rule that two agents never get one lane. A red run with no cause blocks the merge.

## What Changes

- The report of a mismatch also prints the lines around the first failure, when the last 20 lines do not hold them (REQ-VER-017).

This change does not repair the red test. It makes the next red run name its cause. It goes before 099-lead-mode, because the merge waits for it. After the push, CI runs again. A red run gives the cause. A green run leaves the cause open, and the owner decides on the merge.

## Job and measure

Proof.

| Measure | Today | Target |
| --- | --- | --- |
| Red `rerun` reports of a bun or vitest run that show the error text of the first failure | 0 of 1 | Each one with an error of at most 30 lines |
| Lines that a report adds | 0 | At most 62 |

## Out of scope

- A repair of `SCN-LOOP-037-6`, and more text in its errors.
- A second try of a red Verify. It would hide a test that fails at times.
- The output of `task done`. It names the full log on the disk.
- A fixed version of bun in CI.
