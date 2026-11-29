## ADDED Requirements

### Requirement: REQ-LOOP-021 Next reopens a task whose Verify misses its requirement
When no task of the change is open, `next` SHALL run `verify-misses-req` on the change with the baseline applied, before the gate. For the first finding it SHALL return `repair`, the state `oracle_missing`, the task, and the command `task reopen <task> "verify-misses-req: <REQs>"`. The reason SHALL name the rule, the task, the REQs, and the hint.

Refs: REQ-LOOP-008, REQ-CHK-013

#### Scenario: SCN-LOOP-021-1 Repair before the gate
- **WHEN** every task of the change is ticked and one task has a `verify-misses-req` finding
- **THEN** `next --json` returns `action` `repair`, `state` `oracle_missing`, that task, and the reopen command, and after the reopen it returns `start` for the task

#### Scenario: SCN-LOOP-021-2 Baselined finding
- **WHEN** the finding of SCN-LOOP-021-1 is in `.ctx/baseline.json`
- **THEN** `next --json` does not return `oracle_missing`
