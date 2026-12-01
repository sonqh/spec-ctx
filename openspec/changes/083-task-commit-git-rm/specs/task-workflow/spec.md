## MODIFIED Requirements

### Requirement: REQ-TASK-013 Commit per task
When `[loop] commit` is `"task"`, a passing `task done`, a `--manual` close, and a repair run SHALL commit the paths of the task with `git commit --only`. The paths are the files and diff of the evidence, the paths deleted since `task start`, the evidence file, and `tasks.md`. A `git rm` path counts. The subject SHALL be `<task id>: <task text>`, 72 characters at most. A failed commit SHALL print the git error on stderr, keep the task done, and exit 0.

Refs: ADR-012, REQ-TASK-003, REQ-TASK-009

#### Scenario: SCN-TASK-013-1 One commit per task
- **WHEN** `[loop] commit = "task"`, `task start 002/2.1` ran, the task edits `src/a.ts`, and `task done 002/2.1` passes
- **THEN** `HEAD` has the subject `002/2.1: <task text>` and holds `src/a.ts`, the evidence file, and `tasks.md`, and the output ends with `commit: <short sha>`

#### Scenario: SCN-TASK-013-2 Other staged work stays
- **WHEN** `notes.md` is staged before `task done 002/2.1`, and `.ctx/handoff.md` changed
- **THEN** the task commit holds neither, and `notes.md` stays staged

#### Scenario: SCN-TASK-013-3 Off by default
- **WHEN** `spec-ctx.toml` has no `commit` key and `task done 002/2.1` passes
- **THEN** no commit is written and the output has no `commit:` line

#### Scenario: SCN-TASK-013-4 A failed commit keeps the task done
- **WHEN** a `pre-commit` hook exits 1 and `task done 002/2.1` passes
- **THEN** the box is `[x]`, the evidence exists, stderr holds `specctx: commit failed:` and `commit task 002/2.1`, and the exit code is 0

#### Scenario: SCN-TASK-013-5 Deleted, renamed, and odd paths
- **WHEN** the task deletes `src/old.ts`, renames `src/a.ts` to `src/b.ts`, and adds `src/:x`, in a project root that is a subfolder of the git repo
- **THEN** the task commit deletes `src/old.ts`, holds both sides of the rename and `src/:x`, and holds no path outside the root

#### Scenario: SCN-TASK-013-6 Revert reopens the task
- **WHEN** the task commit of `002/2.1` is reverted with `git revert`
- **THEN** the box of `002/2.1` is `[ ]`, its evidence file is gone, and `next --json` returns `start` for `002/2.1`

#### Scenario: SCN-TASK-013-7 Git rm deletion commits
- **WHEN** the task removes the tracked `src/old.ts` with `git rm`, `notes.md` is staged, and `task done 002/2.1` passes
- **THEN** the task commit deletes `src/old.ts`, `notes.md` stays staged and out of the commit, and `git status` lists no change for `src/old.ts`
