# verify-runner Specification

## Purpose
How a `Verify:` clause becomes a command the tool can run.

## Requirements

### Requirement: REQ-VER-001 Verify parsing
The runner SHALL read the task line after the literal `Verify:`. Every code span (backticks) on that line SHALL be a command. Several spans SHALL join with ` && `. A line with no span SHALL be `kind: manual`. The command SHALL run with `sh -c` in the project root with a timeout from config (default 600 s).

#### Scenario: SCN-VER-001-1 One span
- **WHEN** the line ends with ``Verify: `bun test tests/a.test.ts` ``
- **THEN** the parsed command is `bun test tests/a.test.ts`

#### Scenario: SCN-VER-001-2 Two spans
- **WHEN** the line has ``Verify: `bun run build` and `node dist/cli.js --version` ``
- **THEN** the parsed command is `bun run build && node dist/cli.js --version`

#### Scenario: SCN-VER-001-3 Prose
- **WHEN** the line says `Verify: read the transcript`
- **THEN** the parsed kind is `manual`

### Requirement: REQ-VER-002 Dry run
`specctx task verify <id>` SHALL run the task's Verify command and print its exit code and output tail without writing evidence or the checkbox.

#### Scenario: SCN-VER-002-1 Dry run writes nothing
- **WHEN** `task verify 002/2.1` runs
- **THEN** `tasks.md` and `.ctx/evidence/` are unchanged

### Requirement: REQ-VER-003 Timeout
A Verify command that exceeds the timeout SHALL be killed, and `done` SHALL exit 1 with `verify timed out after <n>s`.

#### Scenario: SCN-VER-003-1 Sleep past timeout
- **WHEN** config sets `verify.timeout_s = 1` and the command is `sleep 5`
- **THEN** `done` exits 1 with the timeout message and writes nothing

### Requirement: REQ-VER-004 Working directory prefix
A Verify code span MAY start with `cwd=<path> `. The runner SHALL run the rest of the command with that path, relative to the project root, as the working directory. A path outside the project root SHALL exit 2. The prefix SHALL be stripped from the command stored in evidence and `cwd` SHALL be stored as its own field.

Refs: REQ-VER-001, REQ-TASK-004

#### Scenario: SCN-VER-004-1 Fixture cwd
- **WHEN** the task line has ``Verify: `cwd=tests/fixtures/no-id-repo npx openspec validate --all` ``
- **THEN** the command runs inside that folder and the evidence has `cwd: "tests/fixtures/no-id-repo"`

#### Scenario: SCN-VER-004-2 Outside root
- **WHEN** the prefix is `cwd=../other`
- **THEN** `task done` exits 2 and names the path

### Requirement: REQ-VER-005 Closed tasks by ID
The rerun SHALL set `mb` to `git merge-base HEAD <base>`. A task counts as closed when HEAD marks it `[x]` and `mb` marks it open or lacks it. The key drops the archive date prefix. With two copies of an ID, the active copy wins. With no merge base the rerun SHALL fail with `rerun: no merge base with <base>, fetch full history (fetch-depth: 0)` and name a shallow clone.

Refs: REQ-IDX-005, REQ-ADOPT-008

#### Scenario: SCN-VER-005-1 Closed in the range
- **WHEN** task 1.1 has `[ ]` at `mb` and `[x]` at HEAD, and task 1.2 has `[x]` at both
- **THEN** only task 1.1 counts as closed

#### Scenario: SCN-VER-005-2 Archive in the range
- **WHEN** the archive moved a change after `mb`, and its task 1.1 had `[ ]` at `mb` and has `[x]` at HEAD
- **THEN** the task keeps its ID and counts as closed

#### Scenario: SCN-VER-005-3 No merge base
- **WHEN** no merge base with `<base>` exists
- **THEN** the rerun prints the one line, names a shallow clone when `git rev-parse --is-shallow-repository` prints `true`, and exits 1

### Requirement: REQ-VER-006 Compare a closed task
The rerun SHALL check each closed task in this order. `manual` evidence warns, and fails under `--strict`. Missing evidence fails `no-evidence`. A Verify command or cwd that differs from the evidence fails `verify-drift` and runs nothing. A weak Verify fails under `--strict`. Otherwise it runs the frozen command in the evidence cwd with `verify.timeout_s`. A different exit code or a timeout fails `mismatch`.

Refs: REQ-VER-001, REQ-CHK-005

#### Scenario: SCN-VER-006-1 Manual evidence
- **WHEN** a closed task has `manual` evidence
- **THEN** the line is `warn`, and the run fails under `--strict`

#### Scenario: SCN-VER-006-2 No evidence
- **WHEN** a closed task has no evidence file
- **THEN** the line is `no-evidence` and the run exits 1

#### Scenario: SCN-VER-006-3 Drift runs nothing
- **WHEN** tasks.md has a different command, or a different cwd, than the evidence
- **THEN** the line is `verify-drift` and the command does not run

#### Scenario: SCN-VER-006-4 Weak Verify
- **WHEN** a closed task has the Verify command `true`
- **THEN** the run fails under `--strict` and the command does not run

#### Scenario: SCN-VER-006-5 Exit code mismatch
- **WHEN** the evidence has exit 0 and the frozen command exits 3, or runs past `verify.timeout_s`
- **THEN** the line is `mismatch`

#### Scenario: SCN-VER-006-6 Same exit code
- **WHEN** the frozen command exits like the evidence and prints a different output
- **THEN** the line is `ok`

### Requirement: REQ-VER-007 Run order and report
Closed tasks with the same frozen command and cwd SHALL run once and share the result. Groups run one at a time, in the ID order of their first task, with the current env plus `CI=1` and `SPECCTX_RERUN=1`. A `mismatch` SHALL print file:line, the evidence path, the expected and actual exit, the last 20 lines of output, and one line to reproduce it locally. The line quotes the cwd and the command.

Refs: REQ-VER-006, REQ-VER-003

#### Scenario: SCN-VER-007-1 Dedupe
- **WHEN** tasks 1.1 and 2.1 have the same frozen command and cwd
- **THEN** the command runs once, and both tasks get a line with the same result

#### Scenario: SCN-VER-007-2 Order and env
- **WHEN** closed tasks 2.1 and 1.1 have different commands
- **THEN** the 1.1 command runs first, then the 2.1 command, and each sees `CI=1` and `SPECCTX_RERUN=1`

#### Scenario: SCN-VER-007-3 Mismatch report
- **WHEN** a command exits 3 where the evidence says 0, and the cwd holds a space
- **THEN** the report holds the file:line of the task, the evidence path, `expected exit 0`, `actual exit 3`, the last 20 lines of output, and a `reproduce:` line that starts with `cd '<cwd>' &&`

### Requirement: REQ-VER-008 Replay of the rerun
`scripts/replay-rerun.sh <repo> --since <date>` SHALL visit each first-parent commit C, oldest first. In a temp worktree of C it SHALL run `gate --rerun --base C^1 --json` N times (default 3). It SHALL write a JSON line per commit and `summary.md` under `--out`. It SHALL leave `<repo>` unchanged. It exits 1 for a flaky task, 2 for a usage error, and 0 otherwise.

Refs: REQ-VER-007, ADR-006

#### Scenario: SCN-VER-008-1 Stable task
- **WHEN** a commit closes a task whose Verify exits like the evidence, and the repository has a root commit
- **THEN** the line holds the commit, date, runs, and the task with one result per run. All results agree and `flaky` is false. The root commit has no line. The exit code is 0

#### Scenario: SCN-VER-008-2 Mismatch is data
- **WHEN** a Verify always fails where the evidence says exit 0
- **THEN** every run of the task is `mismatch`, `flaky` is false, the summary counts one `mismatch`, and the exit code is 0

#### Scenario: SCN-VER-008-3 Flaky task
- **WHEN** a Verify alternates between exit 0 and exit 1 across runs
- **THEN** the results of the task differ, `flaky` is true, the summary counts one `flaky`, and the exit code is 1

#### Scenario: SCN-VER-008-4 Environment error
- **WHEN** the `--setup` command fails
- **THEN** the line of each commit holds an `error`, the summary counts it under `errors` and not under `flaky`, and the exit code is 0

#### Scenario: SCN-VER-008-5 Source stays unchanged
- **WHEN** the script ends, after a good run or a failed setup
- **THEN** the HEAD, branches, and status of `<repo>` are as before, and `git worktree list` shows only the main worktree

#### Scenario: SCN-VER-008-6 Usage error
- **WHEN** `--since` is missing, `<repo>` is not a git repository, or `--runs` is not a positive integer
- **THEN** the script prints a usage line to stderr, creates no output, and exits 2

### Requirement: REQ-VER-009 Rerun cwd and spawn errors
The rerun SHALL check that the Verify cwd of a group exists. A missing directory SHALL fail each task of the group as `mismatch` with the reason `cwd does not exist: <dir>`. A spawn error SHALL fail each task of the group as `mismatch` and SHALL not stop the run. The rerun SHALL still print its report and append its log line.

Refs: REQ-VER-006, REQ-VER-007

#### Scenario: SCN-VER-009-1 Missing cwd
- **WHEN** a closed task has evidence with a cwd that names no path
- **THEN** the line is `mismatch` with `cwd does not exist: <dir>`, the command does not run, and the run exits 1

#### Scenario: SCN-VER-009-2 Spawn error
- **WHEN** `runVerify` rejects for a group
- **THEN** each task of the group is `mismatch`, the report is printed, and the log line is appended

### Requirement: REQ-VER-010 Rerun with the merge base at HEAD
When the merge base equals HEAD, `gate --rerun` SHALL print `rerun: merge base is HEAD, nothing to compare. On push, pass --base <the commit before the push>` and exit 0. It SHALL run no Verify command.

Refs: REQ-VER-005, REQ-CLI-009

#### Scenario: SCN-VER-010-1 Base is HEAD
- **WHEN** `gate --rerun` runs on a branch whose merge base with the base ref is HEAD
- **THEN** it prints the one line, runs no command, and exits 0

#### Scenario: SCN-VER-010-2 Older base
- **WHEN** `gate --rerun --base <older commit>` runs
- **THEN** it does not print the line and checks the closed tasks

### Requirement: REQ-VER-011 Non-ASCII change folders
The rerun SHALL read the tree of the merge base with `git ls-tree -z` and split paths on NUL. A change folder with a non-ASCII name SHALL count in the closed-task compare.

Refs: REQ-VER-005

#### Scenario: SCN-VER-011-1 Non-ASCII folder
- **WHEN** the change folder `openspec/changes/042-café` has task 1.1 open at the merge base and `[x]` at HEAD
- **THEN** task 1.1 counts as closed

### Requirement: REQ-VER-012 Replay date and empty range
`scripts/replay-rerun.sh` SHALL read a bare `YYYY-MM-DD` after `--since` as `YYYY-MM-DD 00:00`. When no commit matches it SHALL print `replay: 0 commits since <date>` to stderr and exit 0.

Refs: REQ-VER-008

#### Scenario: SCN-VER-012-1 Bare date
- **WHEN** a commit exists at 00:30 on the `--since` day and the script runs with that date
- **THEN** the script visits the commit

#### Scenario: SCN-VER-012-2 Nothing matches
- **WHEN** no commit is newer than `--since`
- **THEN** stderr holds `replay: 0 commits since <date>` and the exit code is 0

### Requirement: REQ-VER-013 Rerun base checks
`gate --rerun` SHALL print `rerun: base is the zero commit (a new branch), nothing to compare` and exit 0 when `--base` is forty zeros. It SHALL print `rerun: base <ref> is not in this clone. Fetch it or use fetch-depth: 0` and exit 1 when `git rev-parse --verify <base>^{commit}` fails. Both checks run before the merge base and run no Verify command.

Refs: REQ-CLI-009, REQ-VER-010

#### Scenario: SCN-VER-013-1 Zero base
- **WHEN** `gate --rerun --base 0000000000000000000000000000000000000000` runs
- **THEN** it prints the zero commit line, runs no command, and exits 0

#### Scenario: SCN-VER-013-2 Base not in the clone
- **WHEN** `gate --rerun --base` names a commit that the clone lacks
- **THEN** it prints the fetch line with that ref and exits 1

### Requirement: REQ-VER-017 The first failure in the report
When the output of a `mismatch` has a failure line, the report SHALL also print the lines around the first one. The block holds at most 40 lines before it, the line, and 20 lines after it, and none of the last 20 lines. The block stands above the last 20 lines, and each of its lines starts with its number. A failure line starts with `fail:`, `FAIL`, or `(fail)` after spaces and color codes. The rest stays as in REQ-VER-007.

Refs: REQ-VER-007, REQ-LOOP-006, ADR-016

#### Scenario: SCN-VER-017-1 In the middle
- **WHEN** an output of 100 lines has its error text on line 40 and its first `(fail)` on line 45
- **THEN** the report prints lines 5 to 65 with their numbers, and then lines 81 to 100 as before

#### Scenario: SCN-VER-017-2 Near the end
- **WHEN** the first failure line of 100 lines is line 90
- **THEN** the report prints lines 50 to 80 with their numbers, and then lines 81 to 100. No line prints twice

#### Scenario: SCN-VER-017-3 Nothing to add
- **WHEN** the output has no failure line, or it has at most 20 lines
- **THEN** the report is the same as before, byte for byte

#### Scenario: SCN-VER-017-4 Color
- **WHEN** color codes stand before the word `FAIL`
- **THEN** the line counts as a failure line

### Requirement: REQ-VER-018 JUnit reports
`[verify] junit` in `spec-ctx.toml` SHALL hold globs of JUnit XML files, relative to the project root. The default is an empty list. A glob that is absolute or holds `..` SHALL be a config error. The reader SHALL give each `testcase` one state: `failed` with a `failure` or `error` child, else `skipped` with a `skipped` child or the status `notrun` or `disabled`, else `passed`. A file that is no well formed JUnit XML SHALL be unreadable.

Refs: ADR-001, ADR-016, REQ-DIST-002

#### Scenario: SCN-VER-018-1 Reports of four runners
- **WHEN** the reports of `bun test`, `node --test`, vitest, and pytest each hold one passed, one failed, and one skipped test
- **THEN** the reader gives each report one test in each state

#### Scenario: SCN-VER-018-2 A report that breaks off
- **WHEN** a report ends before its root element closes, or its root is `coverage`
- **THEN** the reader gives no test and one reason

#### Scenario: SCN-VER-018-3 Markup inside a failure
- **WHEN** a comment or the CDATA section of a failure holds `<testcase name="x"/>`
- **THEN** the reader counts no test for that text

#### Scenario: SCN-VER-018-4 A path outside the project
- **WHEN** `junit` is `["../out.xml"]`, `["/tmp/out.xml"]`, or `5`
- **THEN** the command exits 2 with one line that names `verify.junit`

#### Scenario: SCN-VER-018-5 Another checkout
- **WHEN** a glob with `**` also reaches `node_modules` and a git worktree below the root
- **THEN** the reader takes no report from them

### Requirement: REQ-VER-019 Result of a scenario
A test SHALL belong to a scenario when a name holds the ID. The name is the one of the test or of its class, not of a suite around it. The form with `_` for each `-` SHALL count too. A `Covers:` tag SHALL give no result. With several tests, the worst state SHALL win: `failed`, then `skipped`, then `passed`. A scenario with no test in a report SHALL have the state `no result`.

Refs: ADR-002, REQ-VER-018

#### Scenario: SCN-VER-019-1 Both forms of the ID
- **WHEN** one test has the name `SCN-UA-004-1 valid code` and another has `test_SCN_UA_004_2_expired`
- **THEN** the first gives a result to SCN-UA-004-1, and the second gives one to SCN-UA-004-2

#### Scenario: SCN-VER-019-2 A longer number
- **WHEN** the only test has the name `SCN-UA-004-12 lockout`
- **THEN** SCN-UA-004-1 has the state `no result`

#### Scenario: SCN-VER-019-3 The worst state wins
- **WHEN** two tests name SCN-UA-004-1, and one passed and one skipped
- **THEN** the state is `skipped`

#### Scenario: SCN-VER-019-4 A tag is no result
- **WHEN** a test file has a `Covers:` tag for SCN-UA-004-2, and no test name holds that ID
- **THEN** the state is `no result`

#### Scenario: SCN-VER-019-5 A failed parent test
- **WHEN** a `node --test` parent names SCN-UA-004-1 and fails after a passed step, so its report shows a suite with no failure
- **THEN** SCN-UA-004-1 has the state `no result`, not `passed`

### Requirement: REQ-VER-020 Results command
`specctx results [change|ID]` SHALL print each requirement, its scenarios with their states, the totals, and each report with its number of tests. With no argument it SHALL print the main specs and the active changes. It SHALL mark a report, and each result from it, as old when a code or test file is newer. It SHALL write nothing and run no test. An unreadable report SHALL give exit 1. No `junit` key SHALL give exit 2. `--json` SHALL hold the same facts.

Refs: ADR-016, REQ-VER-018, REQ-VER-019

#### Scenario: SCN-VER-020-1 The table
- **WHEN** a report has a passed test for SCN-AAA-001-1 and a skipped test for SCN-AAA-001-2
- **THEN** `results` prints both under REQ-AAA-001 with `passed` and `skipped`, prints the totals, and exits 0

#### Scenario: SCN-VER-020-2 One change or one ID
- **WHEN** the argument is a change, active or archived, a requirement, or a scenario
- **THEN** the table holds only the requirements of the change, or the one requirement. An unknown argument exits 2

#### Scenario: SCN-VER-020-3 An old report
- **WHEN** a test file changes after the report
- **THEN** the line of the report names the newer file, and each result from the report ends with `(old report)`

#### Scenario: SCN-VER-020-4 No report yet
- **WHEN** no file matches the globs
- **THEN** every scenario has `no result`, and one line says that no report matches

#### Scenario: SCN-VER-020-5 An unreadable report
- **WHEN** one report of two is not well formed
- **THEN** the table still prints, the line of that report has the reason, and the exit code is 1

#### Scenario: SCN-VER-020-6 No key
- **WHEN** `spec-ctx.toml` has no `junit` key
- **THEN** `results` exits 2, and the line names `[verify] junit`

#### Scenario: SCN-VER-020-7 A renamed and a removed requirement
- **WHEN** the argument is a change that renames one requirement and removes another
- **THEN** the renamed one has its rows, and the removed one has one line that says so and counts in no total
