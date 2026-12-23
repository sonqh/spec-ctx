## ADDED Requirements

### Requirement: REQ-TASK-022 Restart keeps the diff
When `.ctx/current.json` names the same task and holds a `base`, `task start` SHALL write a `base` with the current HEAD. Its `files` SHALL hold only the changed or untracked files whose sha256 equals the one in the old `base`. So `task done` still reports each uncommitted file that changed since the first start. In every other case `task start` writes the `base` of REQ-TASK-009.

Refs: REQ-TASK-009, REQ-TASK-002

#### Scenario: SCN-TASK-022-1 Verify changed after an edit
- **WHEN** `task start` runs, a tracked file that the task line does not name changes, the Verify command of the task changes, `task start` runs again, and `task done` passes
- **THEN** the evidence `diff` holds that file, and the task commit holds it

#### Scenario: SCN-TASK-022-2 Edit from before the first start
- **WHEN** a tracked file already differs from HEAD at the first `task start` and does not change after it, and `task start` runs twice
- **THEN** the evidence `diff` does not hold that file

#### Scenario: SCN-TASK-022-3 HEAD moved between the starts
- **WHEN** a commit adds `src/other.ts` between two starts of one task, and `src/a.ts` holds an uncommitted edit from after the first start
- **THEN** the evidence `diff` holds `src/a.ts` and does not hold `src/other.ts`

#### Scenario: SCN-TASK-022-4 Another task started between
- **WHEN** `task start` runs for task 1.1, then for task 1.2, then for task 1.1 again
- **THEN** the `base` equals the one that a first `task start` writes on the same tree

### Requirement: REQ-TASK-023 Warn on changed files left out
After a task commit, `task done` SHALL print one stderr line that lists the tracked files that still differ from HEAD, outside `.ctx/` and `.claude/`. The line SHALL name the fix of REQ-TASK-016. It SHALL be a line of its own, after the line for untracked files. The command SHALL add no such file, and the exit code SHALL stay 0. `--json` SHALL print no such line. A `--manual` close SHALL print it too.

Refs: REQ-TASK-013, REQ-TASK-016

#### Scenario: SCN-TASK-023-1 Tracked file left
- **WHEN** a task closes with no `task start` or with `--manual`, and a changed tracked file is named by no task line
- **THEN** the commit lacks that file, stderr holds one line that names it and the fix, and the exit code is 0

#### Scenario: SCN-TASK-023-2 Nothing left
- **WHEN** the task commit holds each changed tracked file
- **THEN** stderr holds no such line

#### Scenario: SCN-TASK-023-3 Commit off
- **WHEN** `[loop] commit` is `"off"` and `task done` passes
- **THEN** stderr holds no such line
