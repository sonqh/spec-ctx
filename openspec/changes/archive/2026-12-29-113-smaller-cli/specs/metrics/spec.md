## RENAMED Requirements

- FROM: `### Requirement: REQ-STAT-002 Context ratio`
- TO: `### Requirement: REQ-STAT-002 Bundle size in the evidence`

## MODIFIED Requirements

### Requirement: REQ-STAT-002 Bundle size in the evidence
`task start` SHALL write `bundle_chars` into `.ctx/current.json`. `task done` SHALL copy it into the evidence file.

Refs: REQ-TASK-002, REQ-TASK-004

#### Scenario: SCN-STAT-002-1 Recorded on start
- **WHEN** `task start 005/2.1` prints a bundle of 4,800 characters
- **THEN** `.ctx/current.json` has `bundle_chars: 4800`

#### Scenario: SCN-STAT-002-2 Copied on done
- **WHEN** `task done 005/2.1` passes
- **THEN** the evidence file has `bundle_chars: 4800`

## REMOVED Requirements

### Requirement: REQ-STAT-001 Five metrics
**Reason**: ADR-016 takes it out of the CLI before 1.0, because no job of spec-ctx needs it and a promise would hold it there.
**Migration**: The command `stats` is gone. The evidence files and `.ctx/gate-log.jsonl` still hold the raw facts.

### Requirement: REQ-STAT-003 Evidence and stale catches
**Reason**: ADR-016 takes it out of the CLI before 1.0, because no job of spec-ctx needs it and a promise would hold it there.
**Migration**: The command `stats` is gone. The evidence files and `.ctx/gate-log.jsonl` still hold the raw facts.

### Requirement: REQ-STAT-004 Cycle time and debt
**Reason**: ADR-016 takes it out of the CLI before 1.0, because no job of spec-ctx needs it and a promise would hold it there.
**Migration**: The command `stats` is gone. The evidence files and `.ctx/gate-log.jsonl` still hold the raw facts.

### Requirement: REQ-STAT-005 Gate log and series
**Reason**: ADR-016 takes it out of the CLI before 1.0, because no job of spec-ctx needs it and a promise would hold it there.
**Migration**: `stats` is gone. REQ-CLI-020 holds the gate log.

### Requirement: REQ-STAT-009 Write keeps old rows
**Reason**: ADR-016 takes it out of the CLI before 1.0, because no job of spec-ctx needs it and a promise would hold it there.
**Migration**: The command `stats` is gone. The evidence files and `.ctx/gate-log.jsonl` still hold the raw facts.

### Requirement: REQ-STAT-010 Write sets the README total row
**Reason**: ADR-016 takes it out of the CLI before 1.0, because no job of spec-ctx needs it and a promise would hold it there.
**Migration**: The command `stats` is gone. The evidence files and `.ctx/gate-log.jsonl` still hold the raw facts.
