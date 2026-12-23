## MODIFIED Requirements

### Requirement: REQ-LOOP-002 Fail files and the attempt cap
A non zero Verify exit in `task done` SHALL write `.ctx/evidence/<c>/<t>.fail-<n>.json` with the keys `at`, `attempt`, `stderr_tail`, `task`, `verify`. `attempt` SHALL be the fail files of the task since `current.json.started_at` plus one. A resolved question for the task resets the count. At `[loop] max_attempts`, `task done` SHALL append a question that quotes the fail line and print a `blocked:` line. No command SHALL read a fail file as evidence.

Refs: ADR-006, REQ-TASK-003, REQ-HND-002

#### Scenario: SCN-LOOP-002-1 First failure
- **WHEN** `task start 002/2.2` ran and the Verify command of `002/2.2` exits 1
- **THEN** `.ctx/evidence/002/2.2.fail-1.json` exists with `attempt: 1`, `task: 002/2.2`, `verify.exit: 1`, and the printed tail under `stderr_tail`, no `.ctx/evidence/002/2.2.json` exists, and `task done` exits 1

#### Scenario: SCN-LOOP-002-2 Cap reached
- **WHEN** `[loop] max_attempts = 3` and the third `task done 002/2.2` since `task start` fails
- **THEN** `.ctx/questions/` gains one open question file with `task: 002/2.2` and the text `task 002/2.2 failed Verify 3 times. Last: <the failing line of the tail>. What should change?`, the last line is `blocked: question <k> written. Run specctx handoff resolve <k> "<answer>" to continue.`. A fourth run adds no second question. The exit code is 1

#### Scenario: SCN-LOOP-002-3 Attempt window
- **WHEN** two fail files of `002/2.2` exist from before `current.json.started_at`, or `handoff resolve` closed the question of the cap
- **THEN** the next failure writes `attempt: 1`, and without `current.json` no earlier fail file of the task counts

#### Scenario: SCN-LOOP-002-4 Fail files are not evidence
- **WHEN** `.ctx/evidence/002/2.2.fail-1.json` exists and `002/2.2` is open
- **THEN** `check --strict` reports no `evidence-without-done` for it, `stats` counts no evidence for `002`, and a later passing `task done 002/2.2` writes `2.2.json` and keeps `2.2.fail-1.json`

#### Scenario: SCN-LOOP-002-5 Cap question quotes the failing line
- **WHEN** the third failure of `002/2.2` has the tail `$ bun test`, `FAIL two`, `1 fail`
- **THEN** the new question reads `task 002/2.2 failed Verify 3 times. Last: FAIL two. What should change?`

### Requirement: REQ-LOOP-005 Plan stop in the engine
`handoff ask --change <c> "<text>"` SHALL store the active change folder that matches `<c>` as the `task` of the question, in place of the current task. A `<c>` with no active change SHALL exit 2. While that question is open, `next` SHALL return `ask` with `human: true` for the change. `handoff resolve` SHALL end the stop. No new state file.

Refs: REQ-HND-002, REQ-LOOP-001, ADR-006

#### Scenario: SCN-LOOP-005-1 Plan stop blocks the change
- **WHEN** planning of `002-ids` is complete and `handoff ask --change 002 "plan ready for 002-ids. Approve to start the tasks?"` runs
- **THEN** `.ctx/questions/` gains one open question file with `task: 002-ids`, and `next --json` prints `action: ask`, `human: true`, `task: null`, the question text as the reason, and the command `specctx handoff resolve <n> "<answer>"`

#### Scenario: SCN-LOOP-005-2 Resolve ends the stop
- **WHEN** the question of SCN-LOOP-005-1 is open and `handoff resolve <n> "yes"` runs, or `handoff ask --change 999 "x"` runs with no active change `999`
- **THEN** `next --json` prints the action of the next rule, such as `start`, and the unknown change exits 2 with no question written

### Requirement: REQ-LOOP-007 Archive stop in the engine
`handoff ask --change <c>` SHALL store `stage: plan` with `--plan`, whatever the task state. Else it SHALL store `stage: archive` when every task is `[x]`, or `stage: design`. At the archive stop `next` SHALL return the command `specctx handoff ask --change <c> "archive <c>?"`. The newest archive question, resolved with `--approve` after the newest evidence, SHALL turn the stop into `archive` with `human: false`.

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

### Requirement: REQ-LOOP-009 Plan stop in next
Take a change with planning complete, no `[x]` task, and no current task. It has no `stage: plan` question, or its newest (REQ-LOOP-015) is neither open nor approved. `next` SHALL return `ask` with `human: true`, state `plan_stop`, and the command `specctx handoff ask --change <c> --plan "plan ready for <c>. Approve to start the tasks?"`. A question without `--plan` SHALL not end the stop. `<c>` is the folder name. No config switch.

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
A plan or archive question resolved with `--reject` SHALL keep `next` at that stop. The newest question decides: latest `asked_at`, then highest `n`, then a rejection. `next` SHALL return `ask` at the plan stop and `archive` with `human: true` at the archive stop. The reason names the rejection, `n`, and the answer. A rejected newest plan question SHALL hold after a task started. An open one SHALL print `--approve` and `--reject` in its command.

Refs: REQ-HND-004, REQ-LOOP-007, REQ-LOOP-009

#### Scenario: SCN-LOOP-015-1 Rejected archive
- **WHEN** every task of `002-ids` has evidence and the gate passed, and a human resolves the archive question with `--reject "Not yet, review the notes"`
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
