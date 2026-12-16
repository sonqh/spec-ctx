## MODIFIED Requirements

### Requirement: REQ-STAT-003 Evidence and stale catches
`evidence_ratio` SHALL be command evidence divided by all evidence for the change. `stale_catches` SHALL be the count of reopens whose `reason` contains `stale`. It is deprecated: `task reverify` reopens no task. A reopen is an entry of `reopens` in a live evidence file, or a `.reopened-*.json` file. A task whose reopen waits in a local record counts all its reopens after the next close. Both SHALL list the task IDs behind them in `--json`.

Refs: REQ-TASK-005, REQ-CHK-003, ADR-015

#### Scenario: SCN-STAT-003-1 Ratio
- **WHEN** a change has 9 command and 1 manual evidence files
- **THEN** `evidence_ratio` is `0.90 (9/10)`

#### Scenario: SCN-STAT-003-2 Stale count
- **WHEN** a change has two reopen files with reason `stale-evidence ...` and one with reason `spec changed`
- **THEN** `stale_catches` is 2

#### Scenario: SCN-STAT-003-3 Reopens in the evidence
- **WHEN** a change has one reopen file with reason `stale-evidence a` and a live evidence file whose `reopens` holds `stale-evidence b` and `spec changed`
- **THEN** `stale_catches` is `2 (of 3 reopens)`
