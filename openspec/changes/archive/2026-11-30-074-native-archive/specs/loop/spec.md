## ADDED Requirements

### Requirement: REQ-LOOP-022 Native archive command
At the `archive` action `next` SHALL print the command `<run> archive <c> -y`, where `<run>` is `[cli] run`. The last line of `status` SHALL equal it. Neither SHALL name `[gate] openspec` or `SPECCTX_OPENSPEC` for the archive. The planning commands keep the OpenSpec prefix until change 075.

Refs: REQ-LOOP-001, REQ-LOOP-007, REQ-CLI-010, REQ-CLI-013

#### Scenario: SCN-LOOP-022-1 Native command
- **WHEN** `[cli] run` is `node dist/cli.js`, `[loop] archive` is `auto`, and every task has `[x]` and evidence after a passing gate
- **THEN** `next --json` has `action: archive` and `command: node dist/cli.js archive 001-x -y`, and the last line of `status` is `next: node dist/cli.js archive 001-x -y`

## MODIFIED Requirements

### Requirement: REQ-LOOP-001 Next command
`specctx next [--json] [--change <c>]` SHALL read the files and write none. `--json` prints one object with the sorted keys `action`, `attempt`, `change`, `command`, `human`, `max_attempts`, `reason`, `state`, `task`, `tasks`. `action` SHALL be one of `plan`, `cite`, `start`, `work`, `fix`, `repair`, `gate`, `archive`, `ask`, `stop`. Planning state comes from OpenSpec `status --json`. The human form prints `action:` first and ends with `next: <command>`.

Refs: ADR-006, REQ-CLI-007, REQ-LOOP-002

#### Scenario: SCN-LOOP-001-1 Closed enum
- **WHEN** `next --json` runs on a project in every state of the decision order
- **THEN** every `action` is in the list of ten and every object has the ten keys in sorted order. No file under `.ctx/` changes except the index cache

#### Scenario: SCN-LOOP-001-2 Plan states
- **WHEN** no folder exists under `openspec/changes/` except `archive`, or the OpenSpec status reports `isPlanningComplete: false`, or the OpenSpec command exits 1
- **THEN** `next` prints `action: plan` with `human: true` and the command `<openspec> new change <name>`, then `action: plan` with `nextSteps[0]` as the command, then `action: stop` with a reason that starts with `openspec status failed`

#### Scenario: SCN-LOOP-001-3 Task states
- **WHEN** planning is complete and the change moves through five states. First a task with no REQ. Then a `[x]` task with no evidence. Then a current task with no fail file. Then a current task with one fail file. Then an open task with no current task
- **THEN** `next` prints `cite` with `specctx query --change <c> --kind req`, then `repair` with `specctx task done <t>`, then `work` with `specctx task done <t>`. Then `fix` with `attempt: 1` and the reason of REQ-LOOP-006. Then `start` with `specctx task start <t>`

#### Scenario: SCN-LOOP-001-4 Finish states
- **WHEN** every task has `[x]` and evidence, and `.ctx/gate-log.jsonl` has no `ok: true` line after the newest evidence, then has one. Then an open question names a task of the change
- **THEN** `next` prints `gate` with `specctx gate --strict`, then `archive` with `human: true` and the command of REQ-LOOP-007 under `[loop] archive = "ask"`, or with `human: false` and `specctx archive <c> -y` under `"auto"`. Then `ask` with `human: true` and the question text as the reason before any other rule

### Requirement: REQ-LOOP-007 Archive stop in the engine
`handoff ask --change <c>` SHALL store `stage: plan` with `--plan`, whatever the task state. Else it SHALL store `stage: archive` when every task is `[x]`, or `stage: design`. At the archive stop `next` SHALL return the command `specctx handoff ask --change <c> "archive <c>?"`. The newest archive question, resolved with `--approve` after the newest evidence, SHALL turn the stop into `archive` with `human: false`.

Refs: REQ-LOOP-001, REQ-LOOP-005, REQ-HND-002, REQ-HND-004, ADR-006

#### Scenario: SCN-LOOP-007-1 Archive stop asks
- **WHEN** every task of `002-ids` has `[x]` and evidence, the gate passed, and `[loop] archive` is `ask`
- **THEN** `next --json` prints `action: archive`, `human: true`, and the command `specctx handoff ask --change 002-ids "archive 002-ids?"`

#### Scenario: SCN-LOOP-007-2 Open archive question
- **WHEN** the state of SCN-LOOP-007-1 holds and `handoff ask --change 002 "archive 002-ids?"` runs
- **THEN** `questions.json` gains an open question with `task: 002-ids` and `stage: archive`, and `next --json` prints `action: ask` with `human: true`

#### Scenario: SCN-LOOP-007-3 Resolve approves the archive
- **WHEN** a human resolves the question of SCN-LOOP-007-2 with `handoff resolve <n> --approve "yes"`. Then a second project has only a resolved question with `stage: plan` for the change
- **THEN** `next --json` prints `action: archive`, `human: false`, and `specctx archive 002-ids -y` for the first project, and `human: true` for the second

#### Scenario: SCN-LOOP-007-4 Stage by flag
- **WHEN** `002-ids` has an open task and `handoff ask --change 002 "q"` runs, then `handoff ask --change 002 --plan "p"` runs
- **THEN** the first question has `stage: design` and the second has `stage: plan`
