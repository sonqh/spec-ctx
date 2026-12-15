## MODIFIED Requirements

### Requirement: REQ-CHK-003 Evidence rules
`check --strict` SHALL report three evidence rules. `done-without-evidence`: a `[x]` task in an active change with no evidence file. `stale-evidence`: an evidence file whose `files` digests differ from the tree. It is a warning. `evidence-without-done`: an evidence file whose task is `[ ]`. Archived changes SHALL be exempt from `stale-evidence`. Evidence with `kind: manual` in an active change SHALL print a warning `manual-evidence <task>` that is no finding.

Refs: ADR-004, ADR-015, REQ-TASK-004

#### Scenario: SCN-CHK-003-1 Evidence present
- **WHEN** `.ctx/evidence/001/1.1.json` exists and task 001/1.1 is `[x]` with matching digests
- **THEN** `check --strict` prints `0 findings` for a tree that is otherwise clean

#### Scenario: SCN-CHK-003-2 Hand ticked
- **WHEN** a task is `[x]` and no evidence file exists
- **THEN** `check --strict` reports `done-without-evidence 002/2.1`

#### Scenario: SCN-CHK-003-3 Code changed after done
- **WHEN** `src/a.ts` changes after evidence recorded its digest
- **THEN** `check --strict` prints `warning: stale-evidence 002/2.1 src/a.ts` and exits 0 for a tree that is otherwise clean

#### Scenario: SCN-CHK-003-4 Manual evidence warns
- **WHEN** task 003/4.1 has evidence with `kind: manual` and the change is active
- **THEN** `check --strict` prints `warning: manual-evidence 003/4.1` and still exits 0 for a tree that is otherwise clean

#### Scenario: SCN-CHK-003-5 Recorded deletion
- **WHEN** evidence of 002/2.1 maps `src/old.ts` to `null` and the file is absent, then the file is created again
- **THEN** `check --strict` prints no `stale-evidence` warning for the absent file, and prints `warning: stale-evidence 002/2.1 src/old.ts` after it exists again

## ADDED Requirements

### Requirement: REQ-CHK-026 Evidence integrity
`check --strict` SHALL report two hard rules for active `[x]` tasks. `evidence-invalid`: evidence not a JSON object with the task ID, `kind` `command` or `manual`, and a `files` object of sha256 or `null` values. With `kind: command` it also needs a `verify.command`, `verify.exit` 0, an ISO `at`, and an ISO `verified_at` if set. `verify-drift`: a `kind: command` task whose Verify command or cwd differs from its evidence, as REQ-VER-006 compares them.

Refs: ADR-015, REQ-TASK-004, REQ-VER-006

#### Scenario: SCN-CHK-026-1 Failed exit
- **WHEN** the evidence of 002/2.1 has `kind: command` and `verify.exit: 1`
- **THEN** `check --strict` reports `evidence-invalid 002/2.1` and exits 1

#### Scenario: SCN-CHK-026-2 Empty or damaged file
- **WHEN** the evidence of 002/2.1 is `{}`, or is not JSON
- **THEN** `check --strict` reports `evidence-invalid 002/2.1` and no `stale-evidence` for it

#### Scenario: SCN-CHK-026-3 Bad files map
- **WHEN** the evidence of 002/2.1 has `files` as a list, or a value that is not 64 hex characters and not `null`
- **THEN** `check --strict` reports `evidence-invalid 002/2.1`

#### Scenario: SCN-CHK-026-4 Drift with no file change
- **WHEN** the files of 002/2.1 match its evidence, and its task line changes the Verify command, or sets another cwd
- **THEN** `check --strict` reports `verify-drift 002/2.1` and exits 1

#### Scenario: SCN-CHK-026-6 Kind
- **WHEN** the evidence of 002/2.1 has no `kind`, or `kind: other`
- **THEN** `check --strict` reports `evidence-invalid 002/2.1`

#### Scenario: SCN-CHK-026-7 Manual record for a Verify command
- **WHEN** 002/2.1 has a Verify command in its task line and `kind: manual` evidence with `verify.command` `null`
- **THEN** `check --strict` reports `verify-drift 002/2.1`, because the two commands differ

#### Scenario: SCN-CHK-026-5 Old evidence stays valid
- **WHEN** evidence written by 0.7.3 has no `cwd`, no `verified_at`, and no `reopens`
- **THEN** `check --strict` reports no `evidence-invalid` and no `verify-drift` for it
