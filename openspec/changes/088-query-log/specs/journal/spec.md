## MODIFIED Requirements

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

## ADDED Requirements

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
A list in `q` SHALL hold only IDs of kind `req`, `scn`, or `adr`. It SHALL NOT hold a task or decision ID, because those carry the change folder name. It SHALL NOT hold a code entry, a test entry, a path, a change name, a free-text query, or spec text. `q.n` counts every kind. `SPECCTX_JOURNAL=0` switches `q` off with the rest.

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
