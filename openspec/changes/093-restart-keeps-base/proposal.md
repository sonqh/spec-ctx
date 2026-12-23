## Why

Issue #65 still occurs on 0.8.0. A Verify command changes while its task runs. `task done` then asks for a new `task start`. That start takes the edited tree as the new diff base. The next `task done` leaves the earlier edits out of the evidence and out of the task commit. It prints no warning, because it warns only about untracked files.

The cost grows with parallel work. An agent works in its own worktree. When someone removes that worktree, the file that no commit holds is lost.

## What Changes

- A second `task start` of the current task keeps the files that changed since the first start in the diff of the task (REQ-TASK-022).
- After a task commit, `task done` prints one warning that lists the changed tracked files it left out (REQ-TASK-023).
- The `work` step of the `specctx-run` skill names the new warning.
- The CHANGELOG gets the entry under `## Unreleased`. No version bump.

## Layer and benefit

Layer 2 bug fix, in scope under ADR-007. It is also step 1 of ADR-016, which the owner has not accepted yet. The fix does not depend on that record.

The measure is the steps of issue #65. Today `git status` shows one left out file and stderr says nothing. After the change the commit holds the file.

## Out of scope

- A start of another task between the two starts. `.ctx/current.json` holds one task, so the base of the first task is gone. The new warning covers this case.
- An automatic commit of the files in the warning.
- The labels and the parallel work of issue #81.
