## ADDED Requirements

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
