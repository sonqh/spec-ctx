# journal Specification

## Purpose
The run journal records each spec-ctx run in a project on the local machine. `specctx report` turns the journal into a redacted bug report and computes the north star of ADR-008. The journal holds no repo content and never leaves the machine. See ADR-009.

## Requirements

### Requirement: REQ-JRN-001 Journal write
After a command in a repository with `openspec/`, the CLI entry SHALL append one line to `<root>/.ctx/local/runs.jsonl`. The line has `v`, `at`, `version`, `cmd`, `exit`, `ms`, and `signals`. `cmd` is a known command name or `?`. The line holds no flag value, path, or text. Only the key `q` of REQ-JRN-009 and REQ-JRN-012 holds IDs. It stays under 4 KB. `main()` SHALL write nothing. Help, version, and runs with no root write nothing.

Refs: ADR-009, ADR-010, REQ-CLI-001, REQ-JRN-009

#### Scenario: SCN-JRN-001-1 Line shape
- **WHEN** `status` runs through the built CLI in a repository with `openspec/` and the switch is on
- **THEN** `runs.jsonl` holds one line with sorted keys `at`, `cmd`, `exit`, `ms`, `signals`, `v`, `version`, and `cmd` is `status`

#### Scenario: SCN-JRN-001-2 No root, no write
- **WHEN** `--version`, `--help`, or any command runs where no `openspec/` folder exists
- **THEN** no `.ctx/local` folder appears

#### Scenario: SCN-JRN-001-3 In process calls
- **WHEN** a test calls `main()` in process on a repository
- **THEN** no journal file appears, and an unknown command gives `cmd` of `?` only through the CLI entry

### Requirement: REQ-JRN-002 Signals
`signals` SHALL hold only values of this set: `init-ok`, `context-has-code-or-test`, `empty-context`, `truncated-context`, `usage-error`, `internal-error`, `no-free-lane`, `merge-first`. A kept block of kind code or test in `context` output gives the first. `bundle` gives no signal about blocks. Exit 2 gives `usage-error`. Exit 3 gives `internal-error` and an `err` object with `name`, `code`, and `frames`. A frame is a spec-ctx path and a line. It holds no message.

Refs: REQ-JRN-001, ADR-009

#### Scenario: SCN-JRN-002-1 Context signals
- **WHEN** `context` runs on a task whose bundle keeps a code or test line, then on a path with no links
- **THEN** the first line has `context-has-code-or-test` and the second has `empty-context`

#### Scenario: SCN-JRN-002-2 Usage and truncation
- **WHEN** an unknown command runs, then `context` runs with a budget that omits blocks
- **THEN** the first line has `usage-error`, exit 2, and `cmd` of `?`. The second has `truncated-context`

#### Scenario: SCN-JRN-002-3 Internal error
- **WHEN** a command exits 3 on a damaged index
- **THEN** the line has `internal-error` and `err` with `name`, `code`, and `frames`. No frame is outside the package. No text of the error message appears

#### Scenario: SCN-JRN-002-4 The lane signals
- **WHEN** plain `next` returns `lanes_busy`, then `next --change 002` returns `lanes_busy`, then `next` returns `merge_first` with and without `--change`, then `next` returns `start`
- **THEN** the first line has `no-free-lane`, and each `merge_first` line has `merge-first`. The second line and the last line have no signal

### Requirement: REQ-JRN-003 Journal safety
The journal SHALL create `.ctx/local` only when `<root>/openspec/` is a directory. It SHALL write `.ctx/local/.gitignore` with `*` when absent. Before an append it SHALL rename a file over 256 KB to `runs.1.jsonl`. Any failure SHALL stay silent. The write SHALL NOT change the exit code, stdout, or stderr. `SPECCTX_JOURNAL=0` SHALL switch it off.

Refs: REQ-JRN-001, ADR-009

#### Scenario: SCN-JRN-003-1 Ignore file and rotation
- **WHEN** a run appends to a journal over 256 KB
- **THEN** that file becomes `runs.1.jsonl`, a new `runs.jsonl` holds one line, and `.ctx/local/.gitignore` is `*`

#### Scenario: SCN-JRN-003-2 Off switch and failure
- **WHEN** a run has `SPECCTX_JOURNAL=0`, then a run has a plain file at `.ctx/local`
- **THEN** the first run writes nothing, and the second run keeps its exit code and its output

### Requirement: REQ-JRN-004 Report command
`specctx report` SHALL read `runs.jsonl` and `runs.1.jsonl` and print Markdown to stdout. It lists the spec-ctx, Node, and OS versions. It lists config section and key names with no values. It gives the minutes and runs from the first `init-ok` to the first `context-has-code-or-test`, or `n/a`. It gives p95 ms per cmd, each signal count, and the last internal error. The last line names `gh issue create`.

Refs: REQ-JRN-001, REQ-JRN-002

#### Scenario: SCN-JRN-004-1 North star
- **WHEN** the journal holds `init-ok`, two other runs, then `context-has-code-or-test` ten minutes after `init-ok`
- **THEN** `report` prints 10 minutes and 3 runs. With no `context-has-code-or-test` line it prints `n/a`

#### Scenario: SCN-JRN-004-2 Report content
- **WHEN** `report` runs on a repository whose `spec-ctx.toml` has a `[bundle]` budget
- **THEN** stdout names `bundle` and `budget` with no value, the p95 per `cmd`, the signal counts, and the last internal error. The last line names `gh issue create`

### Requirement: REQ-JRN-005 Report limits
`report` SHALL exit 0 with a clear message when no journal exists. It SHALL skip a line that is not valid JSON. It SHALL never run `gh` and never use the network. Only `report` and the decision of `next` (REQ-LOOP-036) SHALL read `runs.jsonl`. The journal SHALL NOT feed anything else.

Refs: REQ-JRN-004, ADR-003, ADR-016

#### Scenario: SCN-JRN-005-1 No journal
- **WHEN** `report` runs and no journal file exists
- **THEN** it exits 0 and prints a message that says no journal exists

#### Scenario: SCN-JRN-005-2 Read rule
- **WHEN** a source test lists the files under `src/` that name `runs.jsonl`
- **THEN** only the journal module, the report module, and the one reader for `next` appear, and no source file runs `gh` or opens a network socket for `report`

#### Scenario: SCN-JRN-005-3 What next reads
- **WHEN** `next` reads the journal of another worktree
- **THEN** it takes only `cmd`, `exit`, `at`, and `signals`, skips a damaged line, and writes nothing there

### Requirement: REQ-JRN-006 Internal error hint
When a command exits 3, the stderr message SHALL end with one line. The line tells the user to run `report` and to file the output at the spec-ctx issues page. The command in that line SHALL use the run prefix.

Refs: REQ-JRN-004, REQ-CLI-010

#### Scenario: SCN-JRN-006-1 Exit 3 line
- **WHEN** a command exits 3 and the config has `[cli] run = "node dist/cli.js"`
- **THEN** the last stderr line names `node dist/cli.js report` and the issues page

### Requirement: REQ-JRN-007 Absolute package frames only
Every entry of `err.frames` SHALL come from a file with an absolute path inside the package. A frame whose file is not an absolute path, such as `node:internal/...` or `<anonymous>`, SHALL be skipped. This holds also when the working directory is under the package root.

Refs: REQ-JRN-002

#### Scenario: SCN-JRN-007-1 Non-absolute frames skipped
- **WHEN** an error stack holds `node:internal/modules/run_main:12`, `<anonymous>:1`, and a frame under the package root, and the working directory is under that root
- **THEN** `err.frames` holds only the package frame

### Requirement: REQ-JRN-008 Report takes no JSON flag
`specctx report` SHALL exit 2 with a usage error when it gets `--json`. It SHALL print nothing to stdout. The help page of `report` SHALL not list `--json`. Its exit 2 line SHALL say that the command has no JSON output. Without the flag, `report` prints Markdown as REQ-JRN-004 says.

Refs: REQ-JRN-004

#### Scenario: SCN-JRN-008-1 Report with the JSON flag
- **WHEN** `specctx report --json` runs in a repository with `openspec/`
- **THEN** it exits 2, stdout is empty, and stderr names the flag
- **THEN** the help page of `report` does not list `--json`

### Requirement: REQ-JRN-009 Query record
A `context` run and a `task start` run SHALL add the key `q` to their line. `q.ask` lists the asked inputs that are index IDs. `q.omit` lists the IDs whose card ends with `| body omitted`. `q.n` holds the counts `ask`, `body` (IDs printed with a body), and `omit`, even when a count is 0. A run with a non-zero exit adds no `q`. `v` stays 1. A line with no `q` stays valid.

Refs: REQ-JRN-001, ADR-010

#### Scenario: SCN-JRN-009-1 Context line
- **WHEN** `context` runs on a task whose bundle prints two bodies and one card that ends with `| body omitted`
- **THEN** the line has `q.omit` with one ID, no `q.body`, and `q.n` with `ask` 1, `body` 2, and `omit` 1

#### Scenario: SCN-JRN-009-2 Old line
- **WHEN** `report` reads a line with `v` of 1 and no `q`
- **THEN** it counts the line in every older section and adds nothing to the query log

#### Scenario: SCN-JRN-009-3 Failed run
- **WHEN** `context` exits 2 on an unknown input
- **THEN** its line has no `q`

### Requirement: REQ-JRN-010 Line cap
A line with `q` SHALL stay under 4 KB. `ask` keeps at most 32 IDs and `omit` at most 48, in print order. When the line is still over the cap, the writer drops `omit`, then `ask`, and sets `q.cut` to true. A list cut to its limit sets `q.cut` too. `q.n` always stays.

Refs: REQ-JRN-009, REQ-JRN-001

#### Scenario: SCN-JRN-010-1 Many omitted IDs
- **WHEN** a `context` run omits 200 bodies
- **THEN** the line is under 4096 characters, `q.cut` is true, and `q.n.omit` is 200

#### Scenario: SCN-JRN-010-2 Drop order
- **WHEN** `ask` and `omit` fit at their limits but the line is over 4096 characters
- **THEN** the writer drops `omit` first, keeps `ask` while the line fits, and `q.cut` is true

### Requirement: REQ-JRN-011 IDs and counts only
A list in `q` SHALL hold only IDs of kind `req`, `scn`, or `adr`. It SHALL NOT hold a task or decision ID, because those carry the change folder name. It SHALL NOT hold a name of REQ-IDX-029, because a name carries a title. It SHALL NOT hold a code entry, a test entry, a path, a change name, a free-text query, or spec text. `q.n` counts every kind. `SPECCTX_JOURNAL=0` switches `q` off with the rest.

Refs: REQ-JRN-003, ADR-009

#### Scenario: SCN-JRN-011-1 Code and path left out
- **WHEN** `context` runs on a path, and its bundle prints code and test blocks
- **THEN** no list in `q` holds a path or a code or test entry, and `q.n` still counts them

#### Scenario: SCN-JRN-011-2 No text
- **WHEN** a run writes `q` and the test reads the line
- **THEN** every list item is a `req`, `scn`, or `adr` ID of the index, and no spec text or query word appears

#### Scenario: SCN-JRN-011-3 No change name
- **WHEN** `task start` runs for a task of the change folder `add-mfa`, and its bundle omits that task's decisions
- **THEN** no list in `q` holds a task or decision ID, and the text `add-mfa` is not in the line

#### Scenario: SCN-JRN-011-4 No name
- **WHEN** `context` runs on a name and on a task in a project with no ID, and bodies drop
- **THEN** no list in `q` holds a name, and `q.n` still counts them

### Requirement: REQ-JRN-012 Bundle record
A `bundle` run, with or without `--block`, SHALL add `q` with `ask` and `n.ask` only. `ask` follows REQ-JRN-010 and REQ-JRN-011. `--block` runs return early and still record it. No command other than `context`, `task start`, and `bundle` adds `q`.

Refs: REQ-JRN-009, ADR-010

#### Scenario: SCN-JRN-012-1 Bundle ask
- **WHEN** `bundle REQ-AAA-001 REQ-AAA-002` runs, and then `bundle REQ-AAA-001 --block` runs
- **THEN** both lines have `q.ask` and `q.n.ask`, and neither has `q.body` or `q.omit`

#### Scenario: SCN-JRN-012-2 Other commands
- **WHEN** `query`, `related`, and `status` run
- **THEN** their lines have no `q`

### Requirement: REQ-JRN-013 Query section
`report` SHALL print the section `## Query log`. It lists up to 10 IDs from `q.omit`, most frequent first and then by code point of the ID, with their counts. For each source cmd, `context` and `task start`, it gives the runs with `q.n.omit`, their mean with one decimal, the follow-ups of REQ-JRN-014, and the follow-ups per run. It prints `n/a` for a figure with no run, and says how many runs have `q.cut`.

Refs: REQ-JRN-004, REQ-JRN-014, ADR-010

#### Scenario: SCN-JRN-013-1 Lost bodies
- **WHEN** the journal holds three `context` lines, where `REQ-AAA-001` sits in `q.omit` of all three and `REQ-AAA-002` of one
- **THEN** the section lists `REQ-AAA-001` with 3 and `REQ-AAA-002` with 1, in that order

#### Scenario: SCN-JRN-013-2 No query lines
- **WHEN** the journal holds lines with no `q`
- **THEN** the section prints `n/a` for each figure

#### Scenario: SCN-JRN-013-3 Split by source
- **WHEN** one `context` line and one `task start` line each have a follow-up
- **THEN** the section gives 1 follow-up and its per-run figure for each cmd, and no total across both

### Requirement: REQ-JRN-014 Follow-up window
The source of a window is a `context` or `task start` line with `q.n.omit`, even when it is 0. A `bundle` line with `q.ask` SHALL count as a follow-up of the latest earlier source, when 0 to 30 minutes separate them. A negative gap counts nothing. Each asked ID in that source's `q.omit` counts once per source, across all `bundle` lines. Order is file order, `runs.1.jsonl` first. The next source closes the window.

Refs: REQ-JRN-013, REQ-JRN-012

#### Scenario: SCN-JRN-014-1 Follow-up in the window
- **WHEN** a `context` line omits `REQ-AAA-001` and `REQ-AAA-002`, and a `bundle` line 10 minutes later asks for `REQ-AAA-001` and `REQ-AAA-009`
- **THEN** the report counts 1 follow-up for that source line

#### Scenario: SCN-JRN-014-2 Window closed
- **WHEN** a `bundle` line asks for an omitted ID 31 minutes after the `context` line, or after a second `context` line with `q.n.omit` of 0
- **THEN** the report counts no follow-up

#### Scenario: SCN-JRN-014-3 Clock skew
- **WHEN** a `bundle` line has an `at` before the `at` of the `context` line that comes first in file order
- **THEN** the report counts no follow-up

### Requirement: REQ-JRN-015 Query record failure
A throw while the CLI builds or notes `q` SHALL NOT change the exit code, stdout, or stderr. The run SHALL write its line with no `q`. The build and the `note` call in `context`, `bundle`, and `task start` SHALL sit inside a `try` block.

Refs: REQ-JRN-003, REQ-JRN-009

#### Scenario: SCN-JRN-015-1 Throw in the builder
- **WHEN** the build of `q` throws during `context`
- **THEN** the exit code, stdout, and stderr are those of a run with the switch off, and the line has no `q`

### Requirement: REQ-JRN-016 Report list check
`report` SHALL keep an item of a `q` list only when it matches the grammar of a `req`, `scn`, or `adr` ID. It SHALL drop every other item before it counts or prints. It SHALL print an ID only after that check, because the text goes to a public issue.

Refs: REQ-JRN-013, REQ-JRN-011

#### Scenario: SCN-JRN-016-1 Bad items dropped
- **WHEN** a `q.omit` list holds `REQ-AAA-001`, `add-mfa/1.2`, and a string with spaces
- **THEN** the report counts and prints only `REQ-AAA-001`
