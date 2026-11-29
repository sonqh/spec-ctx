## MODIFIED Requirements

### Requirement: REQ-TASK-005 Reopen
`specctx task reopen <id> "<reason>"` SHALL change `[x]` to `[ ]` and append the reason to `.ctx/handoff.md` under `reopened`. It SHALL write `.ctx/local/reopen/<change>/<task>.json` with the time, the reason, and the `diff` and `reopens` of the old evidence. Then it SHALL delete the evidence file. It SHALL write no `reopened-<n>` file. The next close of the task SHALL add `reopens`, the old list plus `{at, reason}`, to the new evidence and delete the record.

Refs: ADR-004, ADR-012

#### Scenario: SCN-TASK-005-1 Reopen after spec change
- **WHEN** `task reopen 005/1.1 "REQ-APPLY-002 changed"` runs
- **THEN** the task is open, `.ctx/evidence/005/1.1.json` and every `1.1.reopened-*` file are absent, the local record holds the reason, and the handoff lists the reason

#### Scenario: SCN-TASK-005-2 Reopens fold into the evidence
- **WHEN** a done task is reopened with `first` and closed, then reopened with `second` and closed
- **THEN** its evidence has `reopens` with two entries in order, with the reasons `first` and `second`, and no record of the task stays under `.ctx/local/reopen/`

### Requirement: REQ-TASK-010 Carry the diff on repair
When `task done` has no matching `base`, it SHALL carry the `diff` paths of the local reopen record of the task into `files` and `diff`. With no record, it SHALL carry the `diff` of the newest `reopened-*` copy of the task. It keeps only paths that still exist and pass the filters of REQ-TASK-009. A source with no `diff` field carries nothing. The note still prints when no path is carried.

Refs: REQ-TASK-009, REQ-TASK-005

#### Scenario: SCN-TASK-010-1 Reopen then done
- **WHEN** a task closed with `diff` of `src/b.ts`, then `task reopen` and `task done` run with no `task start`
- **THEN** the new evidence holds `src/b.ts` in `files` and `diff`, and a reopened copy with no `diff` field carries nothing

#### Scenario: SCN-TASK-010-2 An old copy still carries
- **WHEN** no local record exists and `1.1.reopened-2.json` holds `diff` of `src/c.ts`
- **THEN** `task done` with no `task start` holds `src/c.ts` in `files` and `diff`
