## MODIFIED Requirements

### Requirement: REQ-LOOP-001 Next command
`specctx next [--json] [--change <c>]` SHALL read the files and write none. `--json` prints one object with the sorted keys `action`, `attempt`, `change`, `command`, `human`, `max_attempts`, `reason`, `state`, `task`, `tasks`. `action` SHALL be one of `plan`, `cite`, `start`, `work`, `fix`, `repair`, `gate`, `archive`, `ask`, `stop`, `skill`, `learn`. The human form prints `action:` first and ends with `next: <command>`.

Refs: ADR-017, REQ-CLI-007, REQ-LOOP-002, REQ-LOOP-023

#### Scenario: SCN-LOOP-001-1 Closed enum
- **WHEN** `next --json` runs on a project in every state of the decision order
- **THEN** every `action` is in the list of twelve and every object has the ten keys in sorted order. No file under `.ctx/` changes except the index cache

#### Scenario: SCN-LOOP-001-2 Plan states
- **WHEN** no folder exists under `openspec/changes/` except `archive`, or the change files leave an artifact undone, or `.openspec.yaml` names a schema other than `spec-driven`
- **THEN** `next` prints `action: plan` with `human: true` and the command `<run> new change <name>`, then `action: plan` with the step of REQ-LOOP-024 as the command, then `action: stop` with `state: planning_unsupported`

#### Scenario: SCN-LOOP-001-3 Task states
- **WHEN** planning is complete and the change moves through five states. First a task with no REQ. Then a `[x]` task with no evidence. Then a current task with no fail file. Then a current task with one fail file. Then an open task with no current task
- **THEN** `next` prints `cite` with `specctx query --change <c> --kind req`, then `repair` with `specctx task done <t>`, then `work` with `specctx task done <t>`. Then `fix` with `attempt: 1` and the reason of REQ-LOOP-006. Then `start` with `specctx task start <t>`

#### Scenario: SCN-LOOP-001-4 Finish states
- **WHEN** every task has `[x]` and evidence, and `.ctx/gate-log.jsonl` has no `ok: true` line after the newest evidence, then has one. Then an open question names a task of the change
- **THEN** `next` prints `gate` with `specctx gate --strict`, then `archive` with `human: true` and the command of REQ-LOOP-007 under `[loop] archive = "ask"`, or with `human: false` and `specctx archive <c> -y` under `"auto"`. Then `ask` with `human: true` and the question text as the reason before any other rule

### Requirement: REQ-LOOP-007 Archive stop in the engine
`handoff ask --change <c>` SHALL store `stage: plan` with `--plan`, whatever the task state. Else it SHALL store `stage: archive` when `next` returns `archive` for the change, or `stage: design`. At the archive stop `next` SHALL return the command `specctx handoff ask --change <c> "archive <c>?"`. The newest archive question, approved after the newest evidence, SHALL give `archive` with `human: false`.

Refs: REQ-LOOP-001, REQ-LOOP-005, REQ-HND-002, REQ-HND-004, ADR-006

#### Scenario: SCN-LOOP-007-1 Archive stop asks
- **WHEN** every task of `002-ids` has `[x]` and evidence, the gate passed, and `[loop] archive` is `ask`
- **THEN** `next --json` prints `action: archive`, `human: true`, and the command `specctx handoff ask --change 002-ids "archive 002-ids?"`

#### Scenario: SCN-LOOP-007-2 Open archive question
- **WHEN** the state of SCN-LOOP-007-1 holds and `handoff ask --change 002 "archive 002-ids?"` runs
- **THEN** `.ctx/questions/` gains one open question file with `task: 002-ids` and `stage: archive`, and `next --json` prints `action: ask` with `human: true`

#### Scenario: SCN-LOOP-007-3 Resolve approves the archive
- **WHEN** a human resolves the question of SCN-LOOP-007-2 with `handoff resolve <n> --approve "yes"`. Then a second project has only a resolved question with `stage: plan` for the change
- **THEN** `next --json` prints `action: archive`, `human: false`, and `specctx archive 002-ids -y` for the first project, and `human: true` for the second

#### Scenario: SCN-LOOP-007-4 Stage by flag
- **WHEN** `002-ids` has an open task and `handoff ask --change 002 "q"` runs, then `handoff ask --change 002 --plan "p"` runs
- **THEN** the first question has `stage: design` and the second has `stage: plan`

#### Scenario: SCN-LOOP-007-5 Another question before the archive stop
- **WHEN** every task is `[x]`, `next` returns `skill`, `learn`, or `gate`, also after a rejected archive, and `handoff ask --change 002 "May I rename a file later?"` gets the answer "yes"
- **THEN** the question has `stage: design` and refuses `--approve`, the same step comes back, and after the gate `next` returns `archive` with `human: true`

### Requirement: REQ-LOOP-009 Plan stop in next
Take a change with planning complete, no `[x]` task, and no current task. It has no `stage: plan` question, or its newest (REQ-LOOP-015) is neither open nor approved. After REQ-LEARN-002, `next` SHALL return `ask`, `human: true`, state `plan_stop`, and `specctx handoff ask --change <c> --plan "plan ready for <c>. Approve to start the tasks?"`. A question without `--plan` SHALL not end the stop. `<c>` is the folder name. No config switch.

Refs: REQ-LOOP-005, REQ-LOOP-007, REQ-LOOP-015, ADR-006

#### Scenario: SCN-LOOP-009-1 Plan question due
- **WHEN** planning of `002-ids` is complete, every task has a citation, and the change has no question
- **THEN** `next --json` prints `action: ask`, `human: true`, `state: plan_stop`, `task: null`, and the command `specctx handoff ask --change 002-ids --plan "plan ready for 002-ids. Approve to start the tasks?"`

#### Scenario: SCN-LOOP-009-2 The printed command ends the rule
- **WHEN** the command of SCN-LOOP-009-1 runs, then `handoff resolve <n> --approve "yes"` runs
- **THEN** `next --json` prints `ask` with `question_open` while the question is open, and `start` for the first open task after the resolve

#### Scenario: SCN-LOOP-009-3 No stop after the start
- **WHEN** a task of `002-ids` has `[x]`, or a current task of the change exists, or a human approved the newest question with `stage: plan`. In each case the newest plan question has no rejection
- **THEN** `next --json` does not print `state: plan_stop`

#### Scenario: SCN-LOOP-009-4 Design question keeps the stop
- **WHEN** `handoff ask --change 002-ids "which cache?"` runs during planning, then `handoff resolve <n> "redis"` runs
- **THEN** `next --json` prints `state: plan_stop` with the `--plan` command

### Requirement: REQ-LOOP-015 Rejection holds the stop
A plan or archive question resolved with `--reject` SHALL keep `next` at that stop. The newest question decides: latest `asked_at`, then highest `n`, then a rejection. After REQ-LEARN-002 and REQ-LEARN-006, `next` SHALL return `ask` or `archive` with `human: true`. The reason names the rejection, `n`, and the answer. A rejected newest plan question SHALL hold after a task started. An open one SHALL print `--approve` and `--reject` in its command.

Refs: REQ-LOOP-007, REQ-LOOP-009

#### Scenario: SCN-LOOP-015-1 Rejected archive
- **WHEN** every task of `002-ids` has evidence and the gate passed, and a human resolves the archive question with `--reject "Not yet, review the notes"`. Then the learn step gets its answer and the gate passes again
- **THEN** `next --json` prints `action: archive`, `human: true`, a reason that holds `archive rejected in question <n>` and the answer, and the command that asks a new archive question

#### Scenario: SCN-LOOP-015-2 Rejected plan
- **WHEN** planning of `002-ids` is complete, no task has `[x]`, and a human resolves the plan question with `--reject "Split task 2"`
- **THEN** `next --json` prints `action: ask`, `human: true`, `state: plan_stop`, a reason that holds `plan rejected in question <n>`, and the command that asks a new `--plan` question. A new `--plan` question resolved with `--approve` ends the stop

#### Scenario: SCN-LOOP-015-3 Open question shows the verdict form
- **WHEN** a question with `stage: plan` or `stage: archive` is open
- **THEN** `next --json` prints `action: ask` and a command that holds `--approve` and `--reject`. A question of another stage keeps the command `handoff resolve <n> "<answer>"`

#### Scenario: SCN-LOOP-015-4 Rejection beats the started guard
- **WHEN** a task of `002-ids` has `[x]`, or a current task of the change exists, and a human resolves the newest plan question with `--reject "Split task 2"`
- **THEN** `next --json` prints `action: ask`, `human: true`, `state: plan_stop`, and a reason that holds `plan rejected in question <n>`

#### Scenario: SCN-LOOP-015-5 The highest number decides
- **WHEN** a human approves plan question 1, rejects plan question 2, and later approves plan question 3. The archive stop has the same order
- **THEN** `next --json` holds the stop after question 2, and ends it after question 3

#### Scenario: SCN-LOOP-015-6 Two branches decide one stop
- **WHEN** a merge brings two plan questions of one change with the same `n`, one approved and one asked and rejected later
- **THEN** `next` returns `ask` with state `plan_stop` and the answer of the rejection, whatever the order of the files

### Requirement: REQ-LOOP-026 Newest verification time
Where `next` compares a time with the newest evidence of a change, it SHALL use, for each evidence file, `verified_at`, or `at` when absent. A record of a skill and a learn answer of the change count too, and a note does not. The gate SHALL be due unless its time is after the newest of them. An archive question SHALL approve only when resolved after it. An equal time SHALL count as before.

Refs: REQ-LOOP-007, REQ-TASK-021, ADR-015, REQ-LEARN-003, REQ-LEARN-007

#### Scenario: SCN-LOOP-026-1 Edit after approval
- **WHEN** the gate passed, the archive question was approved, then a recorded file changed and `task reverify` passed
- **THEN** `next --json` prints `action: gate` with `state: gate_due`, and after the gate the archive question is asked again

#### Scenario: SCN-LOOP-026-2 Equal times
- **WHEN** `SPECCTX_NOW` gives the gate log entry and the newest `verified_at` the same time
- **THEN** `next --json` prints `action: gate` with `state: gate_due`

#### Scenario: SCN-LOOP-026-3 Old evidence
- **WHEN** no evidence of the change has `verified_at`
- **THEN** `next` compares with the newest `at`, as before

#### Scenario: SCN-LOOP-026-4 A record after the gate
- **WHEN** the gate passed and then a file under `.ctx/ran/` or a learn answer of the change is newer
- **THEN** `next` returns `gate` with `state: gate_due`
