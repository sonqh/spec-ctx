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
- **THEN** `check --strict` reports no `evidence-without-done` for it, `status` counts the task as open, and a later passing `task done 002/2.2` writes `2.2.json` and keeps `2.2.fail-1.json`

#### Scenario: SCN-LOOP-002-5 Cap question quotes the failing line
- **WHEN** the third failure of `002/2.2` has the tail `$ bun test`, `FAIL two`, `1 fail`
- **THEN** the new question reads `task 002/2.2 failed Verify 3 times. Last: FAIL two. What should change?`

### Requirement: REQ-LOOP-009 Plan stop in next
Take a change with planning complete, no `[x]` task, no current task, and no open or approved newest `stage: plan` question (REQ-LOOP-015). After REQ-LEARN-002, `next` SHALL return `ask`, `human: true`, state `plan_stop`, and `specctx handoff ask --change <c> --plan "plan ready for <c>. Approve to start the tasks?"`. A question without `--plan` does not end the stop. No config switch.

Refs: REQ-LOOP-005, REQ-LOOP-015, ADR-006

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

#### Scenario: SCN-LOOP-009-5 The split in the question
- **WHEN** the plan of `002-ids` has five lanes
- **THEN** the question has the text of SCN-LOOP-009-1, also after a rejection

### Requirement: REQ-LOOP-032 Lanes command
`specctx lanes [--change <c>] [--json]` SHALL print one line for each lane of the active changes: ID, state, task count, title, and what holds it. The first line says how many can start. A `ready` line ends with its start command. A change of other places only gets one line. `--json` has keys `after`, `change`, `closed`, `files`, `id`, `state`, `title`, `total`, `where`, `why`. An unread place gives a stderr line.

Refs: REQ-LOOP-035

#### Scenario: SCN-LOOP-032-1 Human form
- **WHEN** one lane is done, one runs in a worktree, two are ready, and one waits
- **THEN** the first line says that 2 lanes can start now, and five lines follow in plan order. Two ready lanes with one common file count as 1

#### Scenario: SCN-LOOP-032-2 JSON
- **WHEN** `lanes --json` runs twice on the same files
- **THEN** both outputs are equal, and each object has the ten keys in sorted order

#### Scenario: SCN-LOOP-032-3 Nothing active
- **WHEN** no change is active in any place
- **THEN** it prints `no active change` and exits 0

#### Scenario: SCN-LOOP-032-4 Unread place
- **WHEN** git cannot read one branch
- **THEN** stderr names the branch, and the other lanes print

#### Scenario: SCN-LOOP-032-5 Help
- **WHEN** `specctx --help` runs
- **THEN** `lanes` is under `Read`, and `task start` has the flag `--here`

#### Scenario: SCN-LOOP-032-6 Old branches
- **WHEN** this worktree has one change with four lanes and a closed task, and two old branches hold two other changes with twelve lanes
- **THEN** the human form has the first line, four lane lines, and two lines that name the change, its branch, and its count of lanes. `--json` holds all 16 lanes

#### Scenario: SCN-LOOP-032-7 The score
- **WHEN** the plan of 001-a has five lanes and no closed task
- **THEN** the output has the first line, five lane lines, and the shared files of REQ-LOOP-043, and no score

#### Scenario: SCN-LOOP-032-8 No score
- **WHEN** a plan has one lane, or a task that is closed here or in another place, or `lanes --json` runs
- **THEN** the output has no score

## REMOVED Requirements

### Requirement: REQ-LOOP-037 Score of a plan
**Reason**: ADR-016 takes it out of the CLI before 1.0, because no job of spec-ctx needs it and a promise would hold it there. It also counts a merge as nothing, so it guesses.
**Migration**: `lanes` still prints each lane, its state, and the shared files.
