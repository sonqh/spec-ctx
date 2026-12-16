## MODIFIED Requirements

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

## ADDED Requirements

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
