## MODIFIED Requirements

### Requirement: REQ-TASK-009 Diff base at task start
`task start` SHALL write `base` into `.ctx/current.json`: the git HEAD and the sha256 of each changed or untracked file. `task done` SHALL add each file whose digest differs from `base` or that `base` lacks. Ignored files, `.ctx/`, `.claude/`, and the `tasks.md` of a change (REQ-TASK-015) stay out. With no git, no `base`, or a `base` of another task, it adds none (REQ-TASK-010) and prints one stderr note: `no git repo`, `no task start`, or `base lost`.

Refs: REQ-TASK-002, REQ-TASK-004

#### Scenario: SCN-TASK-009-1 File touched since start
- **WHEN** `task start` runs in a git repo, a later edit changes `src/b.ts` and adds the untracked `src/c.ts`, and `task done` runs
- **THEN** evidence `files` holds `src/b.ts` and `src/c.ts` and holds no file that was already changed at start with the same digest

#### Scenario: SCN-TASK-009-2 No git or no base
- **WHEN** the project is not a git repo, or `task done` runs with no `task start` for that task
- **THEN** `files` holds only the named and Verify files, and stderr has one note that names the cause

#### Scenario: SCN-TASK-009-3 Change tasks.md stays out
- **WHEN** a task edits `openspec/changes/c/tasks.md` and `src/a.ts`
- **THEN** evidence `diff` holds `src/a.ts` and not the `tasks.md`

## ADDED Requirements

### Requirement: REQ-TASK-015 Change tasks.md rule
The evidence rule of REQ-TASK-009 SHALL skip only `openspec/changes/<name>/tasks.md` and `openspec/changes/archive/<name>/tasks.md`, relative to the project root. A file named `tasks.md` at any other path SHALL count as a named, Verify, or diff file. The task commit SHALL add the `tasks.md` of its own change.

Refs: REQ-TASK-009, REQ-TASK-013

#### Scenario: SCN-TASK-015-1 Fixture tasks.md commits
- **WHEN** a task creates `tests/fixtures/x/openspec/changes/c/tasks.md` and `task done` passes
- **THEN** the task commit holds that file

#### Scenario: SCN-TASK-015-2 Own tasks.md commits
- **WHEN** the task closes and sets its checkbox
- **THEN** the task commit holds the `tasks.md` of its change with `[x]`

### Requirement: REQ-TASK-016 Warn on files left out
After a task commit, `task done` SHALL print one stderr line that lists the untracked files that git does not ignore, outside `.ctx/`. The line SHALL name the fix: name the file in the task line, then run `task reopen <id>` and `task done <id>`. The command SHALL add no such file, and the exit code SHALL stay 0. `--json` SHALL print no such line. A `--manual` close SHALL print it too.

Refs: REQ-TASK-013

#### Scenario: SCN-TASK-016-1 Untracked file left
- **WHEN** a task closes with no `task start` or with `--manual`, and an untracked file is named by no task line
- **THEN** the commit lacks that file, stderr holds one line that names it and the fix, and the exit code is 0

#### Scenario: SCN-TASK-016-2 Nothing left
- **WHEN** git ignores each untracked file or the commit holds it
- **THEN** stderr holds no such line

### Requirement: REQ-TASK-017 Agent skill copies
The task commit SHALL hold the changed tracked skill copies under `.agents/skills`, as it holds those under `.claude/skills`.

Refs: REQ-TASK-013

#### Scenario: SCN-TASK-017-1 Agents copy commits
- **WHEN** a tracked `.agents/skills/x/SKILL.md` changed and `task done` passes
- **THEN** the task commit holds it
