## ADDED Requirements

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
