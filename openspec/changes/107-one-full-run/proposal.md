## Why

Two agents built changes 105 and 106 at the same time. Both finished in about 35 minutes. The first code of both was ready after 6 minutes. Two things held the agents after that.

- **The full tests run four times for each change.** They run in the last task, after the archive, and in the `code` job of GitHub. The `rerun` job there repeats the command of the last task. On this machine, the four local runs of 105 and 106 took about 24 of the 35 minutes, one after the other.
- **Each change edits the same text files.** The two pull requests had a conflict in `CHANGELOG.md`, `README.md`, and the metrics file of the day. One agent also waited 267 seconds for `CHANGELOG.md`. So the second pull request needs a merge and one more CI run.

The owner said before that a CI run for each small push wastes time.

## What Changes

1. **One full run here, one on GitHub.** The last task runs the checks of its docs. `bun run ci:local` runs once, after the archive and before the push. The `rerun` job then has no full run to repeat.
2. **One changelog file for each change**, `changelog/<NNN>.md`. The release joins these files into `CHANGELOG.md`.
3. **Shared numbers change at the release only.** The archive no longer edits the total row of `README.md` and the metrics file of the day. The line `Archived:` goes from `README.md`, because the archive folder holds the same facts.

## Job and measure

Coordination.

| Measure | Today | Target |
| --- | --- | --- |
| Full test runs for one change, with those on GitHub | 4 | 2 |
| Files with a conflict between two parallel changes with separate code | 3 | 0 |

## The choice of the owner

When does the one full run on this machine happen?

- **After the archive (recommended).** It tests the state that goes to GitHub. A fault that only the full run shows then needs a commit after the archive. That is rare. Since change 093, 11 last tasks held the full run, and the evidence shows no failure.
- **Before the archive, as evidence of the last task.** The task stays open for a repair. But GitHub repeats the run in its `rerun` job, so the count is 3.

## Choices of the agent

- This changes the process of this repository only. The engine and the `specctx-run` skill for other projects stay the same.
- The entries that `CHANGELOG.md` already has under `## Unreleased` stay there.
- We lose the metrics row on the day of each archive. The evidence files stay, so `specctx stats` still prints each change.

## Out of scope

- Faster tests.
- Fewer jobs on GitHub.
