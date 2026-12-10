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
A `context` run and a `task start` run SHALL add the key `q` to their line. `q.ask` lists the asked inputs that are index IDs. `q.body` lists the IDs printed with a body. `q.omit` lists the IDs whose card ends with `| body omitted`. `q.n` holds the count of each full list. `v` stays 1. A line with no `q` stays valid.

Refs: REQ-JRN-001, ADR-010

#### Scenario: SCN-JRN-009-1 Context line
- **WHEN** `context` runs on a task whose bundle prints two bodies and one card that ends with `| body omitted`
- **THEN** the line has `q.ask` with the task ID, `q.body` with two IDs, `q.omit` with one ID, and `q.n` with 1, 2, and 1

#### Scenario: SCN-JRN-009-2 Old line
- **WHEN** `report` reads a line with `v` of 1 and no `q`
- **THEN** it counts the line in every older section and adds nothing to the query log

### Requirement: REQ-JRN-010 Line cap
A line with `q` SHALL stay under 4 KB. `ask` keeps at most 32 IDs, `body` and `omit` at most 48, in print order. When the line is still over the cap, the writer drops `body`, then `omit`, then `ask`, and sets `q.cut` to true. A list cut to its limit sets `q.cut` too. `q.n` always stays.

Refs: REQ-JRN-009, REQ-JRN-001

#### Scenario: SCN-JRN-010-1 Many omitted IDs
- **WHEN** a `context` run omits 200 bodies
- **THEN** the line is under 4096 characters, `q.cut` is true, and `q.n.omit` is 200

#### Scenario: SCN-JRN-010-2 Drop order
- **WHEN** `ask`, `body`, and `omit` fit at their limits but the line is over 4096 characters
- **THEN** the writer drops `body` first, keeps `omit` and `ask` while the line fits, and `q.cut` is true

### Requirement: REQ-JRN-011 IDs and counts only
A list in `q` SHALL hold only inputs and blocks that the index knows by an ID of kind `req`, `scn`, `adr`, `decision`, or `task`. It SHALL NOT hold a code entry, a test entry, a path, a change name, a free-text query, or spec text. `q.n` counts every kind. `SPECCTX_JOURNAL=0` switches `q` off with the rest.

Refs: REQ-JRN-003, ADR-009

#### Scenario: SCN-JRN-011-1 Code and path left out
- **WHEN** `context` runs on a path, and its bundle prints code and test blocks
- **THEN** no list in `q` holds a path or a code or test entry, and `q.n` still counts them

#### Scenario: SCN-JRN-011-2 No text
- **WHEN** a run writes `q` and the test reads the line
- **THEN** every list item matches an ID of the index, and no spec text or query word appears

### Requirement: REQ-JRN-012 Bundle record
A `bundle` run, with or without `--block`, SHALL add `q` with `ask` and `n.ask` only. `ask` follows REQ-JRN-010 and REQ-JRN-011. No command other than `context`, `task start`, and `bundle` adds `q`.

Refs: REQ-JRN-009, ADR-010

#### Scenario: SCN-JRN-012-1 Bundle ask
- **WHEN** `bundle REQ-AAA-001 REQ-AAA-002` runs, and then `bundle REQ-AAA-001 --block` runs
- **THEN** both lines have `q.ask` and `q.n.ask`, and neither has `q.body` or `q.omit`

#### Scenario: SCN-JRN-012-2 Other commands
- **WHEN** `query`, `related`, and `status` run
- **THEN** their lines have no `q`

### Requirement: REQ-JRN-013 Query section
`report` SHALL print the section `## Query log`. It lists up to 10 IDs from `q.omit`, most frequent first and then by ID, with their counts. It gives the runs with `q.n.omit`, the mean of `q.n.omit`, the follow-ups of REQ-JRN-014, and the follow-ups per run. It prints `n/a` for a figure with no run, and says how many runs have `q.cut`.

Refs: REQ-JRN-004, REQ-JRN-014, ADR-010

#### Scenario: SCN-JRN-013-1 Lost bodies
- **WHEN** the journal holds three `context` lines, where `REQ-AAA-001` sits in `q.omit` of all three and `REQ-AAA-002` of one
- **THEN** the section lists `REQ-AAA-001` with 3 and `REQ-AAA-002` with 1, in that order

#### Scenario: SCN-JRN-013-2 No query lines
- **WHEN** the journal holds lines with no `q`
- **THEN** the section prints `n/a` for each figure

### Requirement: REQ-JRN-014 Follow-up window
A `bundle` line with `q.ask` SHALL count as a follow-up of the latest earlier line with `q.n.omit`, when that line is at most 30 minutes older. Each asked ID that sits in that `q.omit` counts once for that source line. Order is file order, `runs.1.jsonl` first. A later line with `q.n.omit` closes the window.

Refs: REQ-JRN-013, REQ-JRN-012

#### Scenario: SCN-JRN-014-1 Follow-up in the window
- **WHEN** a `context` line omits `REQ-AAA-001` and `REQ-AAA-002`, and a `bundle` line 10 minutes later asks for `REQ-AAA-001` and `REQ-AAA-009`
- **THEN** the report counts 1 follow-up for that `context` line

#### Scenario: SCN-JRN-014-2 Window closed
- **WHEN** a `bundle` line asks for an omitted ID 31 minutes after the `context` line, or after a second `context` line that omits nothing
- **THEN** the report counts no follow-up
