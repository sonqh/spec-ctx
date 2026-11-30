## Why

With `[loop] commit = "task"`, `task done` makes one commit per task. In changes 073 to 076 the commits left out new files, and the lead added them by hand each time. The cases were 26 fixture files named `tasks.md` under `tests/fixtures/validate/`, one under `tests/fixtures/archive/`, three under `tests/fixtures/planning/`, and `src/validate/messages.ts`.

There are three causes.

- `skipPath` in `src/tasks/files.ts` drops every path whose basename is `tasks.md`. Change 066 meant only the `tasks.md` of a change folder, which the task edits after the evidence.
- A task closed with no `task start` has no diff base. Its evidence holds only named and Verify files, so a new unnamed file reaches no commit.
- `changedSkillCopies` reads `.claude/skills` only. The copies under `.agents/skills` are never added.

## What Changes

- The evidence rule skips only `openspec/changes/<name>/tasks.md` and the same file under `openspec/changes/archive/`, at the project root. A fixture `tasks.md` counts as work.
- `task done` prints one warning on stderr when the commit leaves untracked, not ignored files in the work tree. The line names the fix: name the file in the task line, then run `task reopen` and `task done`. It adds no file.
- The task commit holds the changed skill copies under `.agents/skills` as well.
- `next` stays as it is. The warning is not state (design D3).

## Layer and benefit

Layer 2, a bug fix (ADR-007 item 3). The skills close a task and trust that its commit holds the work. The measure is a check on the next change: 078 needs 0 hand `git add`. A task that leaves a new file out of its commit prints one warning.

## Out of scope

- No automatic `git add` of an unrelated file.
- No change of what a commit holds, beyond the `tasks.md` rule and the `.agents` copies.
- No new `next` state.
