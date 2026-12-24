## Why

The owner said that each push starts a full CI run, also a push that changes only specs. That wastes time.

An earlier version of this plan let `rerun` skip tasks after a push with no new code. The review on pull request #85 found a false green. An archive moves a folder that an old Verify uses as its cwd. The full run is red, and the short run is green. We ran the example and saw both results. The owner withdrew that part.

Most of the time came from the size of pull request #84. Its `rerun` job took up to 19 minutes for 65 tasks. Twelve earlier green runs on smaller pull requests took 15 seconds to 8 minutes.

## What Changes

- `CLAUDE.md` tells an agent to push less often (REQ-GOV-034).

No CI file, script, or engine code changes.

## Job and measure

Proof. The measure is the number of CI runs of one pull request. Pull request #84 had 23 for 8 changes, so 2.9 for each change. The target is at most 2, one for each stop for the owner.

## Out of scope

- Any shorter form of `rerun`.
