## Why

Each change lands as one commit of 22 to 60 files today, so a revert removes the whole change. The owner wants one commit for each scope of work, so a revert of one commit removes one task. The engine already knows the scope of a task. Since change 066, its evidence names the files that the task line names, that its Verify command names, and that the diff touched since `task start`. ADR-012 records the decision. The owner asked for it on 2026-11-29, ahead of the order of ADR-010.

## What Changes

- New config key `[loop] commit`, `"off"` or `"task"`, default `"off"`. `init` writes it with a comment. This repository sets `"task"` (REQ-LOOP-020).
- With `"task"`, `task done` commits the files of the task after a pass, a manual note, or a repair. The list is the evidence files, the diff, and the deleted paths since `task start`, plus `tasks.md`. Other staged work stays staged. A failed commit leaves the task done and names the retry (REQ-TASK-013).
- New command `specctx commit task|plan|archive`. The plan commit holds the change folder, its new ADRs, and the session files. The archive commit holds the files that the archive steps write and lists any other changed path (REQ-LOOP-020).
- The `specctx-run` skill runs `commit plan` and `commit archive` at the two stops (REQ-SKL-007).

## Layer and benefit

Layer 2, the loop. The owner decided it under ADR-009 and ADR-012. It does not change how the skills use retrieval. The gain is revert. `git revert <sha>` of a task commit removes the code, the tests, the evidence, and the checkbox of one task together, and `next` then returns `start` for it. A side gain: each task commit carries `Refs: <REQ IDs>`, so `git log --grep REQ-X` lists the commits of a requirement.

## Planned measure

This change cannot commit its own tasks, because `commit = "task"` turns on after task 2.2. Change 071 is the first one built with it. Its record counts the commits and the files of each, against the 60 files of the one 069 commit. Here SCN-TASK-013-6 reverts one task commit in a test and checks that `next` returns `start` for that task.

## Out of scope

- Push, amend, rebase, and squash.
- Fewer evidence files. Change 071 does that.
- A commit per `handoff write`.
