## Why

The owner said that each push starts a full CI run, also a push that changes only specs. That wastes time.

- The `rerun` job takes 5 to 19 minutes. Each other job takes less than 3 minutes, and they run at the same time.
- `rerun` compares with `main`. So each push runs the Verify of each task that the pull request ever closed. Pull request #84 had 65.
- In 12 of its 23 runs, no code was different from an earlier green run.

It goes before 099-lead-mode, because each later pull request gains from it.

## What Changes

- After a green `rerun`, CI records the commit and a digest of the code (REQ-GOV-033).
- When a later push of the same pull request has the same digest, `rerun` checks only the tasks that closed since that commit.
- When anything is unclear, `rerun` checks all tasks as today.
- `CLAUDE.md` tells an agent to push less often (REQ-GOV-034).

The test jobs and the spec gate stay as they are.

**What gets weaker.** The Verify of an old task can read a doc, such as a `grep` in `CHANGELOG.md`. After a push that changes only this doc, it does not run again. A test that fails at times also shows itself less often.

## Job and measure

Proof.

| Measure, on the 23 runs of pull request #84 | Today | With this change |
| --- | --- | --- |
| Runs that need all tasks | 23 | 11 |
| Time in `rerun` | About 263 minutes | About 125 minutes, an estimate |
| Wait after a push with only specs | 7 to 19 minutes | About 3 minutes, an estimate |

## Out of scope

- A faster full run, and a change of the engine or of the action for other projects.
- `[skip ci]` and path filters. The first leaves the last commit with no result. GitHub compares the second with `main`, so they skip nothing here.
- The local `ci:local` before a push.
