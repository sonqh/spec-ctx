# task-workflow Specification

## Purpose
Three commands own the task checkbox and the evidence behind it.

## Requirements

### Requirement: REQ-TASK-001 Next task
`specctx task next [--change <name>]` SHALL print the open task that REQ-LOOP-034 picks. It SHALL print `<id>  <text>`, then the REQ IDs the task cites, then its Verify command. With no open task it SHALL print `no open task. Every task in the active changes is done. Next: archive <change>.` and exit 1. With no free lane it SHALL print the reason of `next` and exit 1. `--json` SHALL include `id`, `text`, `reqs`, `verify`, `bundle_command`.

Refs: REQ-LOOP-034

#### Scenario: SCN-TASK-001-1 Order within a group
- **WHEN** tasks 2.1 is open and 2.2 is open
- **THEN** `task next` prints 2.1

#### Scenario: SCN-TASK-001-2 Skip done
- **WHEN** 1.1 and 1.2 are done and 1.3 is open
- **THEN** `task next` prints 1.3

#### Scenario: SCN-TASK-001-3 Nothing open
- **WHEN** every task in the active change `009-x` is done
- **THEN** it prints `no open task. Every task in the active changes is done. Next: archive 009-x.` and exits 1

#### Scenario: SCN-TASK-001-4 Busy lanes
- **WHEN** the only open lane runs in another worktree
- **THEN** `task next` prints the reason that `next` gives and exits 1

### Requirement: REQ-TASK-002 Start
`specctx task start <id>` SHALL print what `specctx context <id>` prints for the task. A task with no REQ gets one hint line that names `specctx query --change --kind req`. Then one footer `-- bundle <n> chars, <p>% of <m> chars of spec text`. `<m>` counts canonical REQ, SCN, and decision text. It SHALL write `.ctx/current.json` with the task id, start time, and Verify command. A done or missing task exits 2. `bundle` prints no footer.

Refs: REQ-QRY-003, REQ-STAT-002

#### Scenario: SCN-TASK-002-1 Start prints the bundle
- **WHEN** `task start 002/2.1` runs and the task cites `[REQ-TASK-001]`
- **THEN** stdout starts with the same blocks as `context 002/2.1`, holds `-- REQ-TASK-001 |`, and `.ctx/current.json` names `002/2.1`

#### Scenario: SCN-TASK-002-2 Already done
- **WHEN** the task is `[x]`
- **THEN** it exits 2 and prints `task 002/2.1 is done`

#### Scenario: SCN-TASK-002-3 Footer
- **WHEN** `task start` runs on the fixture task `add-mfa/1.3`
- **THEN** the last line matches `^-- bundle \d+ chars, \d+(\.\d)?% of \d+ chars of spec text$` and `specctx bundle REQ-UA-004` prints no such line

#### Scenario: SCN-TASK-002-4 No REQ gives a hint
- **WHEN** `task start add-mfa/1.3` runs on the no-ID fixture after `adopt` and the task line cites no REQ
- **THEN** stdout has the blocks of `context add-mfa/1.3`, then the line `task add-mfa/1.3 cites no REQ. Run specctx query --change add-mfa --kind req to list its requirements, then add [REQ-<CAP>-NNN] to the task line.`, then the footer

#### Scenario: SCN-TASK-002-5 The Verify command is frozen
- **WHEN** `task start 002/2.1` runs and the task line has Verify: `true`
- **THEN** `.ctx/current.json` holds `"verify": "true"` beside `bundle_chars`, `started_at`, and `task`, and a task with no Verify code span gets `"verify": null`

#### Scenario: SCN-TASK-002-6 Shared task number
- **WHEN** an active task and an archived task share one ID, and `task start` runs on it
- **THEN** the output reflects the refs of the active task, and `context` for the same ID prints the same blocks

### Requirement: REQ-TASK-003 Done
`specctx task done <id>` SHALL run the Verify command. Exit 0 writes `.ctx/evidence/<change>/<task>.json` and sets `[x]` on that line. A non zero exit writes a fail file (REQ-LOOP-002), prints the output tail, then `Verify failed (exit <n>). The task stays open.`, and exits 1. `--manual` SHALL be required without a Verify command and refused with one. A `[x]` task with no evidence gets the same run. A Verify command that differs from `current.json` exits 2.

Refs: ADR-004, ADR-006, REQ-VER-001

#### Scenario: SCN-TASK-003-1 Passing verify
- **WHEN** the Verify command exits 0
- **THEN** the task line is `[x]`, the evidence file exists, and the rest of `tasks.md` is byte-identical

#### Scenario: SCN-TASK-003-2 Failing verify
- **WHEN** the Verify command exits 1
- **THEN** `tasks.md` is unchanged, no evidence file exists, the last line is `Verify failed (exit 1). The task stays open.`, and `task done` exits 1

#### Scenario: SCN-TASK-003-3 Manual evidence
- **WHEN** the task has prose Verify and `--manual "reviewed output by eye"` is given
- **THEN** the evidence has `kind: manual` and the note

#### Scenario: SCN-TASK-003-4 Manual required
- **WHEN** the task has prose Verify and no `--manual`
- **THEN** it exits 2 and says a `--manual` note is required

#### Scenario: SCN-TASK-003-5 Manual refused on a Verify command
- **WHEN** the task line has Verify: `echo ok` and `task done 002/2.1 --manual "seen"` runs
- **THEN** it exits 2 with `task 002/2.1 has a Verify command. Run it with specctx task done 002/2.1.`, writes no evidence, and the box stays as it is

#### Scenario: SCN-TASK-003-6 Repair of a hand tick
- **WHEN** the task is `[x]` with no evidence file and `task done` runs
- **THEN** a Verify exit 0 writes the evidence and keeps `[x]`. A Verify exit 1 prints `Verify failed (exit 1). The task stays open.` and keeps `[x]` with no evidence. A `[x]` task with evidence exits 2 with `task 002/2.1 is done`

#### Scenario: SCN-TASK-003-7 Verify changed since start
- **WHEN** `task start 002/2.1` ran, the Verify code span on the task line changed, and `task done 002/2.1` runs
- **THEN** it exits 2 with `task 002/2.1: the Verify command changed since task start. Run specctx task start 002/2.1 again.`, runs nothing, and the same edit with `current.json` naming another task runs the command

#### Scenario: SCN-TASK-003-8 Fail file on a failed run
- **WHEN** the Verify command of `002/2.2` exits 1 twice after `task start 002/2.2`
- **THEN** `.ctx/evidence/002/2.2.fail-1.json` and `2.2.fail-2.json` exist with `attempt` 1 and 2, the box stays `[ ]`, `check --strict` reports no finding on either file, and `--json` prints `attempt`, `fail`, and `question: null`

#### Scenario: SCN-TASK-003-9 Question at the cap
- **WHEN** the failure count reaches `[loop] max_attempts`
- **THEN** `.ctx/questions/` has one open question file with the task ID, the output ends with `blocked: question <k> written. Run specctx handoff resolve <k> "<answer>" to continue.`, `--json` prints `question: <k>`, and the exit code is 1

### Requirement: REQ-TASK-004 Evidence shape
Each evidence file SHALL be JSON with sorted keys: `task`, `reqs`, `kind`, `verify`, `files`, `diff`, `at`, `tool_version`, and optional `verified_at`. `at` and `diff` SHALL record the completion. `verify` SHALL hold the newest pass. `files` SHALL map each file the task line or Verify names, and each REQ-TASK-009 file, to its sha256 then, or `null` if absent. `verified_at` falls back to `at`. A tag alone SHALL not add a file. Equal inputs differ only in times.

Refs: ADR-004, ADR-015

#### Scenario: SCN-TASK-004-1 Files digested
- **WHEN** the task line names `src/a.ts` in backticks and the file exists
- **THEN** evidence `files` has `src/a.ts` with its sha256

#### Scenario: SCN-TASK-004-2 Tag alone
- **WHEN** a task cites REQ-TASK-001, `src/a.ts` carries its tag, and neither the task line nor Verify names the file
- **THEN** evidence `files` does not hold `src/a.ts`, and a later edit of `src/a.ts` leaves the task fresh

#### Scenario: SCN-TASK-004-3 Verify block and times
- **WHEN** `task done 002/2.1` passes, and later `task reverify 002-ids` passes for it
- **THEN** `verify` holds `command`, `exit`, `stdout_sha256`, and `stderr_tail` of 20 lines at most, `diff` is sorted, `at` and `diff` keep the values of the close, and `verified_at` is the time of the reverify

### Requirement: REQ-TASK-005 Reopen
`specctx task reopen <id> "<reason>"` SHALL change `[x]` to `[ ]` and append the reason to `.ctx/handoff.md` under `reopened`. It SHALL write `.ctx/local/reopen/<change>/<task>.json` with the time, the reason, and the `diff` and `reopens` of the old evidence. Then it SHALL delete the evidence file. It SHALL write no `reopened-<n>` file. The next close of the task SHALL add `reopens`, the old list plus `{at, reason}`, to the new evidence and delete the record.

Refs: ADR-004, ADR-012

#### Scenario: SCN-TASK-005-1 Reopen after spec change
- **WHEN** `task reopen 005/1.1 "REQ-APPLY-002 changed"` runs
- **THEN** the task is open, `.ctx/evidence/005/1.1.json` and every `1.1.reopened-*` file are absent, the local record holds the reason, and the handoff lists the reason

#### Scenario: SCN-TASK-005-2 Reopens fold into the evidence
- **WHEN** a done task is reopened with `first` and closed, then reopened with `second` and closed
- **THEN** its evidence has `reopens` with two entries in order, with the reasons `first` and `second`, and no record of the task stays under `.ctx/local/reopen/`

### Requirement: REQ-TASK-007 Next command
`specctx task next --json` SHALL set `bundle_command` to the `context` command for the task, with the run prefix and the budget of the config. It names the answer that `task start` prints.

Refs: REQ-TASK-001, REQ-TASK-002, REQ-QRY-015

#### Scenario: SCN-TASK-007-1 Context command
- **WHEN** `task next --json` runs and the next task is `002/2.1`
- **THEN** `bundle_command` starts with `context 002/2.1`, behind the run prefix

### Requirement: REQ-TASK-008 No machine paths in evidence
`task done` SHALL replace the project root and its real path with `.` and the home directory with `~`. This applies to `verify.stderr_tail` of evidence, `stderr_tail` of a fail file, and the cap question. The longest path SHALL go first. A match SHALL need a start of text or a character other than a letter, digit, `.`, `_`, or `-` before it. `verify.command` and printed output SHALL not change.

Refs: REQ-TASK-004, REQ-LOOP-002, REQ-VER-006

#### Scenario: SCN-TASK-008-1 Root and home redacted
- **WHEN** the project root is `<r>`, `HOME` is `<h>` outside it, and a passing Verify writes `<r>/a.ts` and `<h>/x` to stderr
- **THEN** `verify.stderr_tail` is `./a.ts` and `~/x` on two lines, `verify.command` equals the task line command, and the printed output keeps the full paths

#### Scenario: SCN-TASK-008-2 Fail file and cap question redacted
- **WHEN** a failing Verify writes `FAIL <r>/a.test.ts` three times in a row
- **THEN** each fail file holds `FAIL ./a.test.ts`, and the cap question reads `Last: FAIL ./a.test.ts.`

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

### Requirement: REQ-TASK-010 Carry the diff on repair
`task done` SHALL carry the `diff` paths of the local reopen record of the task into `files` and `diff`, with or without a matching `base`. With no matching `base` and no record, it SHALL carry the `diff` of the newest `reopened-*` copy of the task. It keeps only paths that still exist and pass the filters of REQ-TASK-009. A source with no `diff` field carries nothing. The note still prints when no base matches and no path is carried.

Refs: REQ-TASK-009, REQ-TASK-005

#### Scenario: SCN-TASK-010-1 Reopen then done
- **WHEN** a task closed with `diff` of `src/b.ts`, then `task reopen` and `task done` run with no `task start`
- **THEN** the new evidence holds `src/b.ts` in `files` and `diff`, and a reopened copy with no `diff` field carries nothing

#### Scenario: SCN-TASK-010-2 An old copy still carries
- **WHEN** no local record exists and `1.1.reopened-2.json` holds `diff` of `src/c.ts`
- **THEN** `task done` with no `task start` holds `src/c.ts` in `files` and `diff`

#### Scenario: SCN-TASK-010-3 Carry joins the new diff
- **WHEN** a task closed with `diff` of `src/b.ts`, `task reopen` ran, the repair edits `src/d.ts`, and `task done` passes
- **THEN** the new evidence holds both `src/b.ts` and `src/d.ts` in `diff`

### Requirement: REQ-TASK-011 Full Verify output in a log
`task done` SHALL write the stdout and stderr of each Verify run, in arrival order, to `.ctx/local/verify.log`, after a pass, a failure, or a timeout. Each run SHALL replace the file. The directory SHALL hold a `.gitignore` with `*`. On a failure or a timeout the text output SHALL add `full output: .ctx/local/verify.log` after the tail and before the refusal line. `--json` SHALL add the key `log`. `task verify` SHALL write no log.

Refs: REQ-TASK-003, REQ-LOOP-002, REQ-JRN-003

#### Scenario: SCN-TASK-011-1 Cause outside the tail
- **WHEN** the Verify command prints `FAIL one` on stdout, then 30 lines on stderr, and exits 1
- **THEN** the printed tail holds no `FAIL one`, `.ctx/local/verify.log` holds `FAIL one` and all 30 lines, the line before the refusal is `full output: .ctx/local/verify.log`, and the last line stays `Verify failed (exit 1). The task stays open.`

#### Scenario: SCN-TASK-011-2 A new run replaces the log
- **WHEN** a failing run is followed by a passing run that prints `ok`
- **THEN** `.ctx/local/verify.log` holds `ok` and no line of the failing run, and the evidence file has no key that names the log

#### Scenario: SCN-TASK-011-3 JSON, ignore file, and dry run
- **WHEN** `task done --json` fails in a project with no `.ctx/local/`, and `task verify` runs after it
- **THEN** the JSON has `log: ".ctx/local/verify.log"`, `.ctx/local/.gitignore` holds `*`, and `task verify` leaves the log unchanged

### Requirement: REQ-TASK-012 Task number without a change key
`task start`, `task done`, `task verify`, and `task reopen` SHALL accept a task number without a change key, such as `1.1`, when exactly one active change holds that task. When two or more active changes hold it, they SHALL exit 2 with `no task <n>. Did you mean <a> or <b>?`. The IDs go in code point order. An archived task SHALL never match a number without a key.

Refs: REQ-IDX-005

#### Scenario: SCN-TASK-012-1 One active change
- **WHEN** only `006-reader-first` is active, it holds task 1.1, and `task start 1.1` runs
- **THEN** it starts `006/1.1`

#### Scenario: SCN-TASK-012-2 Two active changes
- **WHEN** `add-mfa` and `add-sso` both hold task 1.1 and `task start 1.1` runs
- **THEN** it exits 2 with `no task 1.1. Did you mean add-mfa/1.1 or add-sso/1.1?`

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

### Requirement: REQ-TASK-014 Task done refuses a weak oracle
Before it runs the Verify command, `task done` SHALL run the rule `verify-misses-req` for the task on a fresh index, with the baseline applied. With a finding it SHALL exit 1, print the rule, the task, the REQs, and the hint, and leave the box as it was. It SHALL write no evidence and no fail file, and it SHALL not run the command. `--manual` SHALL stay as it was.

Refs: REQ-TASK-002, REQ-CHK-013

#### Scenario: SCN-TASK-014-1 Warning on close
- **WHEN** `task done` runs for a task that cites REQ-AAA-001 with Verify: `bun test tests/b.test.ts`, and `tests/b.test.ts` covers only REQ-BBB-001
- **THEN** it exits 1, stderr names `verify-misses-req`, the task, REQ-AAA-001, and the hint. The box stays `[ ]`, and no evidence and no fail file exist. `--json` prints the rule and the hint

#### Scenario: SCN-TASK-014-2 JSON and a clean close
- **WHEN** the test file gains `// Covers: REQ-AAA-001`, or the Verify line names a test that covers it, and `task done` runs again
- **THEN** it runs the command and closes the task

#### Scenario: SCN-TASK-014-3 No test file named
- **WHEN** the Verify is `npm test` or names no indexed test file
- **THEN** `task done` works as before

#### Scenario: SCN-TASK-014-4 Baselined finding
- **WHEN** the finding is in `.ctx/baseline.json`, and `next` returns `repair` with `task done` for the task
- **THEN** `task done` closes the task as before

#### Scenario: SCN-TASK-014-5 Hand tick with a weak oracle
- **WHEN** a hand ticked a task with no evidence, its Verify runs no test of the cited REQ, and no baseline holds the finding
- **THEN** `next` returns `repair` with `state: oracle_missing` and the reopen command, not `task done`, also while other tasks are open

#### Scenario: SCN-TASK-014-6 The current task has a weak oracle
- **WHEN** the Verify of the current task runs no test of the cited REQ
- **THEN** the reason of `next` says that `task done` refuses, and names the requirement to cover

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

### Requirement: REQ-TASK-018 A failed commit shows its cause
A failed task commit or `commit` command SHALL print `specctx: commit failed: <last line>` as the first stderr line. `<last line>` is the last non-empty line of git stderr, else of git stdout. A task commit SHALL end that line with `. Run <retry> to retry.` When the output has more than one non-empty line, `git output:` SHALL follow. Its last 10 non-empty lines SHALL follow that, each indented by two spaces.

Refs: REQ-TASK-013, REQ-LOOP-020

#### Scenario: SCN-TASK-018-1 Hook output
- **WHEN** a `pre-commit` hook prints `index rebuilt`, then `stale-evidence 002/1.1 package.json`, then exits 1, and `task done 002/2.1` passes
- **THEN** the first stderr line is `specctx: commit failed: stale-evidence 002/1.1 package.json. Run <run> commit task 002/2.1 to retry.`, then `git output:`, `  index rebuilt`, and `  stale-evidence 002/1.1 package.json` follow, and the exit code is 0

#### Scenario: SCN-TASK-018-2 Twelve lines
- **WHEN** the hook prints 12 lines `line 1` to `line 12` and exits 1, and `commit plan` runs
- **THEN** stderr holds `specctx: commit failed: line 12` and `  line 3` to `  line 12`, holds no `  line 2`, and the exit code is 1

### Requirement: REQ-TASK-019 Reopen keeps a diff base
`task reopen <id>` SHALL write a diff base, as `task start` takes it, into the local reopen record of the task. `task done` SHALL use that base when `.ctx/current.json` holds no base of the task. `task reopen` SHALL leave `.ctx/current.json` as it is.

Refs: REQ-TASK-009, REQ-TASK-005, REQ-LOOP-021

#### Scenario: SCN-TASK-019-1 The repair keeps its diff
- **WHEN** task `1.1` is done, `task reopen 1.1 "stale"` runs, then `src/new.ts` is created, then `task done 1.1` passes with no `task start`
- **THEN** the evidence holds `src/new.ts` in `files` and `diff`, and stderr holds no `no diff base` note

#### Scenario: SCN-TASK-019-2 The current task stays
- **WHEN** `task start 1.2` ran and `task reopen 1.1 "stale"` runs
- **THEN** `.ctx/current.json` holds the same bytes as before, and `next --json` still returns the action it returned before the reopen for `1.2`

### Requirement: REQ-TASK-020 Reverify command
`specctx task reverify <c>` SHALL select each `[x]` task of the active change with `kind: command` whose evidence has a stale path. It SHALL group them by Verify cwd and command, and run each group once, in task ID order. On an `evidence-invalid` or `verify-drift` finding of the change it SHALL exit 1 before any run. It never reopens a task, ticks a box, or commits. `--json` prints one summary.

Refs: ADR-015, REQ-CHK-003, REQ-CHK-026, REQ-VER-007

#### Scenario: SCN-TASK-020-1 One group
- **WHEN** tasks 1.1, 1.2, and 1.3 of `002-ids` have the Verify `bun test` and record `src/a.ts`, and `src/a.ts` changes
- **THEN** `task reverify 002-ids` runs `bun test` once, writes new evidence for the three tasks, leaves `tasks.md` and git as they were, and exits 0

#### Scenario: SCN-TASK-020-2 Only changed tasks run
- **WHEN** 1.1 and 1.2 have stale paths with two Verify commands, and 1.3 has a third Verify and no stale path
- **THEN** the command runs two groups and does not run the Verify of 1.3

#### Scenario: SCN-TASK-020-3 Integrity first
- **WHEN** 1.1 has a stale path and the evidence of 1.2 is `{}`
- **THEN** `task reverify 002-ids` prints `evidence-invalid 002/1.2`, runs no Verify, and exits 1

#### Scenario: SCN-TASK-020-4 Manual evidence is not run
- **WHEN** 1.1 has `kind: manual` evidence with a stale path and no other task is stale
- **THEN** the command runs nothing, prints `reverify: nothing to run`, and exits 0

#### Scenario: SCN-TASK-020-5 Summary
- **WHEN** the run of SCN-TASK-020-1 uses `--json`
- **THEN** it prints one object with the keys `duration_ms`, `executions`, `failed`, `groups`, `passed`, and `selected`, with `selected` 3 and `executions` 1

### Requirement: REQ-TASK-021 Reverify snapshot
Before any run, `task reverify` SHALL read the path set P as S0 and select against S0. P holds the evidence keys, named files, and Verify files of every `[x]` task of the change. If all groups pass and P reads the same after the runs, it SHALL write `verify`, `verified_at`, and `files` of each selected task, with `files` from S0. A changed P fails as `verify-mutated`. ENOENT reads as `null`. Other read errors fail. `at` and `diff` stay.

Refs: ADR-015, REQ-TASK-004, REQ-TASK-020

#### Scenario: SCN-TASK-021-1 One group changes the input of another
- **WHEN** the Verify of group B rewrites `src/a.ts`, which group A records
- **THEN** the command prints `verify-mutated src/a.ts`, writes no evidence, and exits 1

#### Scenario: SCN-TASK-021-2 A fresh task input changes
- **WHEN** a Verify rewrites `src/c.ts`, which only the fresh task 1.3 records
- **THEN** the command prints `verify-mutated src/c.ts` and writes no evidence

#### Scenario: SCN-TASK-021-3 Recorded deletion
- **WHEN** 1.1 records `src/old.ts`, a later task deleted it, and the Verify of 1.1 passes
- **THEN** the evidence of 1.1 maps `src/old.ts` to `null`

#### Scenario: SCN-TASK-021-4 Unreadable input
- **WHEN** a path in P exists but cannot be read
- **THEN** the command fails as `input-unreadable <path>`, runs no Verify, and writes no evidence

#### Scenario: SCN-TASK-021-5 One failed group
- **WHEN** groups A and B pass and group C exits 1
- **THEN** no evidence changes and the command exits 1

#### Scenario: SCN-TASK-021-6 New named file
- **WHEN** 1.1 is selected by a change of `src/login.ts`, and its task line now also names `src/auth.ts`
- **THEN** the new evidence of 1.1 maps `src/auth.ts` to the digest of the first read

#### Scenario: SCN-TASK-021-7 History stays
- **WHEN** the run of SCN-TASK-020-1 passes
- **THEN** each new evidence file keeps its `at`, `diff`, and `reopens`, and holds a `verified_at` after its `at`

#### Scenario: SCN-TASK-021-9 Second run changes nothing
- **WHEN** the run of SCN-TASK-020-1 passed and nothing changed since
- **THEN** a second run selects 0 tasks, runs nothing, writes no evidence, and leaves git as it was

#### Scenario: SCN-TASK-021-8 Resume after a partial write
- **WHEN** a run stopped after it wrote the evidence of 1.1 and before 1.2
- **THEN** the next run selects only 1.2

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

### Requirement: REQ-TASK-024 A run with no executed test
With `[verify] junit` set, `task done`, `task verify`, and `task reverify` SHALL read each matching report that the Verify run created or changed. When these reports hold no test, or only skipped tests, or one is unreadable, a run with exit 0 SHALL count as a failed Verify. The output SHALL name the reports and the cause. A run that writes no report SHALL count by its exit code alone.

Refs: ADR-004, ADR-016, REQ-TASK-003, REQ-TASK-021, REQ-VER-018, REQ-LOOP-002

#### Scenario: SCN-TASK-024-1 Every test skips
- **WHEN** the Verify exits 0 and its report holds 2 skipped tests
- **THEN** `task done` exits 1, the last line says that all 2 tests skipped, the box stays `[ ]`, no evidence exists, and a fail file exists

#### Scenario: SCN-TASK-024-2 No test at all
- **WHEN** the Verify exits 0 and its report holds no test
- **THEN** `task done` exits 1, and the box stays `[ ]`

#### Scenario: SCN-TASK-024-3 One test ran
- **WHEN** the run writes two reports, one with only skipped tests and one with a passed test
- **THEN** `task done` closes the task

#### Scenario: SCN-TASK-024-4 An old report
- **WHEN** a report with only skipped tests exists before the run, and the Verify is a build that writes no report
- **THEN** `task done` closes the task, and stderr has one note that the run wrote no report

#### Scenario: SCN-TASK-024-5 Reverify
- **WHEN** a done task is stale, and its Verify now skips every test
- **THEN** `task reverify` exits 1, prints the cause, and leaves the evidence as it was

#### Scenario: SCN-TASK-024-6 No key
- **WHEN** `spec-ctx.toml` has no `junit` key and the report holds only skipped tests
- **THEN** `task done` closes the task

#### Scenario: SCN-TASK-024-7 An unreadable report
- **WHEN** the Verify exits 0 and leaves half a report
- **THEN** `task done` exits 1 and names the file

### Requirement: REQ-TASK-025 Reports are no input of a task
Evidence SHALL record no file that matches `[verify] junit`, also when the task line or the Verify command names it. `task reverify` SHALL accept a Verify that rewrites such a file. So the report of a later run makes no closed task stale.

Refs: ADR-015, REQ-TASK-004, REQ-TASK-009, REQ-TASK-021

#### Scenario: SCN-TASK-025-1 The Verify names the report
- **WHEN** the Verify command names `out/junit.xml` and writes it, git does not ignore it, and the task closes
- **THEN** neither `files` nor `diff` of the evidence holds `out/junit.xml`

#### Scenario: SCN-TASK-025-2 Evidence from before the key
- **WHEN** older evidence records `out/junit.xml`, the key now matches it, and `task reverify` runs a Verify that rewrites it
- **THEN** the command exits 0, and the new evidence does not hold the file

#### Scenario: SCN-TASK-025-3 The task commit
- **WHEN** `[loop] commit` is `task`, and the Verify changes a tracked report and adds a new one
- **THEN** no warning of `task done` names a report as a file that the commit left out
