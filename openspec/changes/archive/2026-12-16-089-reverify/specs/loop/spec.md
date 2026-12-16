## MODIFIED Requirements

### Requirement: REQ-LOOP-008 Stale evidence in next
`next` SHALL return `repair` with state `evidence_stale` when a `[x]` task with `kind: command` has a stale path. The rule comes after the open task rule, REQ-LOOP-021, and REQ-LOOP-019, and before the gate. `task` SHALL be the earliest stale task and `tasks` SHALL list all of them. `reason` SHALL join `stale-evidence <t> <file>` per task with `, `. `command` SHALL be `specctx task reverify <c>`.

Refs: REQ-LOOP-001, REQ-CHK-003, REQ-TASK-020, ADR-015

#### Scenario: SCN-LOOP-008-1 Earliest stale task
- **WHEN** tasks 1.1 and 1.2 of `002-ids` have `[x]` and evidence that names `src/a.ts`. Then `src/a.ts` changes, every task is `[x]`, and no task is current
- **THEN** `next --json` prints `action: repair`, `task: 002/1.1`, `tasks: ["002/1.1", "002/1.2"]`, `state: evidence_stale`, the reason `stale-evidence 002/1.1 src/a.ts, stale-evidence 002/1.2 src/a.ts`, and the command `specctx task reverify 002-ids`

#### Scenario: SCN-LOOP-008-2 Current task first
- **WHEN** the tree of SCN-LOOP-008-1 has task 2.1 open, first as the current task and then with no current task
- **THEN** `next --json` prints `action: work` for `002/2.1`, then `action: start` for `002/2.1`. After 2.1 is done and `task reverify 002-ids` passes, `next` no longer prints `repair`

#### Scenario: SCN-LOOP-008-3 One stale task
- **WHEN** only task 1.2 of `002-ids` has stale evidence and every task is `[x]`
- **THEN** `next --json` prints `task: 002/1.2`, `tasks: ["002/1.2"]`, the reason `stale-evidence 002/1.2 src/a.ts`, and the command `specctx task reverify 002-ids`

## ADDED Requirements

### Requirement: REQ-LOOP-025 Reverify attempts
A failed `task reverify` SHALL write one fail file `.ctx/evidence/<key>/reverify.fail-<n>.json` with `at`, `attempt`, `groups`, `kind: reverify`, `reason`, `stderr_tail`, and `tasks`. `attempt` SHALL count the reverify fail files of the change after its newest verification time and its newest resolved `stage: reverify` question, plus one. At `[loop] max_attempts` it SHALL append a question with `stage: reverify` and print `blocked:`.

Refs: REQ-LOOP-002, REQ-LOOP-017, REQ-LOOP-026, ADR-015

#### Scenario: SCN-LOOP-025-1 One batch is one attempt
- **WHEN** 13 tasks share one failing group and `[loop] max_attempts = 3`
- **THEN** `task reverify` writes one fail file with `attempt: 1` and 13 `tasks`, `.ctx/evidence/.gitignore` holds `*.fail-*.json`, and no question is added

#### Scenario: SCN-LOOP-025-2 Several groups fail
- **WHEN** three groups fail in one run
- **THEN** one fail file is written with `attempt: 1` and three `groups`

#### Scenario: SCN-LOOP-025-3 Cap reached
- **WHEN** the third reverify of the change fails, by a group or as `verify-mutated`
- **THEN** a question with `task: 002-ids` and `stage: reverify` is open, the last line starts with `blocked:`, and `next --json` prints `action: ask`

#### Scenario: SCN-LOOP-025-4 The window
- **WHEN** fail files of `task done` exist for 002/1.1, the cap question was resolved, or another change has a reverify fail file
- **THEN** none of them counts, and the next failure writes `attempt: 1`

### Requirement: REQ-LOOP-027 Integrity repair in next
Before the rule of REQ-LOOP-008, `next` SHALL take the earliest `[x]` task with an `evidence-invalid` or `verify-drift` finding. With `evidence-invalid` and a Verify command it SHALL return `repair`, state `evidence_invalid`, and `specctx task reopen <t> "evidence-invalid" && specctx task done <t>`. Else it SHALL follow REQ-LOOP-028. REQ-LOOP-008 SHALL skip such a task.

Refs: REQ-CHK-026, REQ-LOOP-008, REQ-LOOP-028, ADR-015

#### Scenario: SCN-LOOP-027-1 Damaged evidence
- **WHEN** every task of `002-ids` is `[x]` and the evidence of 1.2 is not JSON
- **THEN** `next --json` prints `action: repair`, `task: 002/1.2`, `state: evidence_invalid`, and the command `specctx task reopen 002/1.2 "evidence-invalid" && specctx task done 002/1.2`

#### Scenario: SCN-LOOP-027-2 No loop on the gate
- **WHEN** every task is `[x]`, the files of 1.1 match its evidence, and its task line has a new Verify command
- **THEN** `next --json` does not print `action: gate`

#### Scenario: SCN-LOOP-027-3 No fail file
- **WHEN** `task reverify 002-ids` runs while 1.2 has `evidence-invalid`
- **THEN** it exits 1, and no `reverify.fail-<n>.json` exists

### Requirement: REQ-LOOP-028 Drift needs a human
For `verify-drift`, or `evidence-invalid` with no Verify command, `next` SHALL return `repair`, state `verify_drift`, and `specctx task reverify <c>`. `task reverify` SHALL keep the evidence and add one open question with `stage: drift` and `task: <t>`. It prints `blocked:` and exits 1. An approval resolved after the evidence time of the task SHALL give the repair of REQ-LOOP-027. A rejection SHALL give `ask` until the line matches.

Refs: REQ-LOOP-027, REQ-HND-002, ADR-015

#### Scenario: SCN-LOOP-028-1 Weaker Verify stops
- **WHEN** the Verify of 1.1 changes from `bun test tests/auth` to `true`
- **THEN** `task reverify 002-ids` adds an open question with `stage: drift` and `task: 002/1.1` that names both commands, keeps the evidence of 1.1, writes no fail file, and `next --json` prints `action: ask` with `human: true`

#### Scenario: SCN-LOOP-028-2 Approved drift
- **WHEN** a human resolves the drift question of SCN-LOOP-028-1 with `--approve`
- **THEN** `next --json` prints `action: repair` with `specctx task reopen 002/1.1 "verify-drift" && specctx task done 002/1.1`

#### Scenario: SCN-LOOP-028-3 Rejected drift
- **WHEN** a human resolves it with `--reject`, and the task line still differs
- **THEN** `next --json` prints `action: ask` with `human: true` and a reason that names the rejection. After the line matches the evidence again, `next` no longer stops

#### Scenario: SCN-LOOP-028-4 Damaged manual evidence
- **WHEN** 1.3 has no Verify command and its evidence is not JSON
- **THEN** `task reverify` adds a question with `stage: drift` for `002/1.3`, and `next` prints no `task done` for it

#### Scenario: SCN-LOOP-028-5 One question
- **WHEN** a drift question for 1.1 is open and `task reverify` runs again
- **THEN** no second question is added

#### Scenario: SCN-LOOP-028-6 The approval names one change
- **WHEN** the question of SCN-LOOP-028-1 stores the digest of the old and new command and cwd in `drift_key`. A human approves it. Then the task line gets another command or cwd
- **THEN** `next --json` prints `state: verify_drift` with `specctx task reverify 002-ids`, and `task reverify` adds a new drift question

### Requirement: REQ-LOOP-026 Newest verification time
Where `next` compares a time with the newest evidence of a change, it SHALL use, for each evidence file, `verified_at`, or `at` when absent. The gate SHALL be due unless its time is after the newest of them. An archive question SHALL approve only when resolved after it. An equal time SHALL count as before.

Refs: REQ-LOOP-007, REQ-TASK-021, ADR-015

#### Scenario: SCN-LOOP-026-1 Edit after approval
- **WHEN** the gate passed, the archive question was approved, then a recorded file changed and `task reverify` passed
- **THEN** `next --json` prints `action: gate` with `state: gate_due`, and after the gate the archive question is asked again

#### Scenario: SCN-LOOP-026-2 Equal times
- **WHEN** `SPECCTX_NOW` gives the gate log entry and the newest `verified_at` the same time
- **THEN** `next --json` prints `action: gate` with `state: gate_due`

#### Scenario: SCN-LOOP-026-3 Old evidence
- **WHEN** no evidence of the change has `verified_at`
- **THEN** `next` compares with the newest `at`, as before

## REMOVED Requirements

### Requirement: REQ-LOOP-010 Stale tasks named under a current task
**Reason**: ADR-015. A stale path no longer waits for a repair after the current task. It waits for `task reverify` at the end of the change, so the `stale waiting` note names nothing to do.
**Migration**: None. `reason` of `work` and `fix` no longer ends with `stale waiting`.
