## MODIFIED Requirements

### Requirement: REQ-HND-002 Open questions
`.ctx/questions.json` SHALL hold a JSON list sorted by `n` of `{n, asked_at, task, text, status, answer?, resolved_at?}`. `handoff ask "<text>"` SHALL append an open question with the next `n`, the current task, and the time. `handoff resolve <n> "<answer>"` SHALL resolve question `n` with the answer and the time. Before the first write of `questions.json`, a command SHALL migrate an old `handoff.md`. No command SHALL read `handoff.md` for questions otherwise.

Refs: ADR-006

#### Scenario: SCN-HND-002-1 Ask and resolve
- **WHEN** `handoff ask "exit 1 or 2?"` then `handoff resolve 1 "exit 2"` run
- **THEN** `open_questions` is empty and `resolved` has the question and the answer

#### Scenario: SCN-HND-002-2 Ask writes the file
- **WHEN** `handoff ask "first?"` runs with current task `002/3.1`
- **THEN** `questions.json` holds one object with `n` 1, `task` `002/3.1`, `status` `open`, an `asked_at` time, and the output reads `open question 1 added`

#### Scenario: SCN-HND-002-3 Resolve by number
- **WHEN** questions 1 and 2 are open and `handoff resolve 1 "yes"` runs
- **THEN** question 1 is `resolved` with `answer` `yes` and a `resolved_at` time, question 2 stays open, `handoff.md` lists `Q2` under `open_questions`, and `handoff resolve 1 "again"` exits 2 with `no open question 1`

#### Scenario: SCN-HND-002-4 Migrate once
- **WHEN** `questions.json` is absent and `handoff.md` holds one `open_questions` item and two `resolved` items
- **THEN** `handoff write` writes the three into `questions.json`, prints `migrated 3 question(s) to .ctx/questions.json`, and a second run prints no `migrated` line

#### Scenario: SCN-HND-002-5 Ask before the first write
- **WHEN** `questions.json` is absent, `handoff.md` holds three `resolved` items, and `handoff ask "new?"` runs
- **THEN** it prints `migrated 3 question(s) to .ctx/questions.json`, `questions.json` holds the three as `resolved` and `new?` as question 4, and `handoff write` lists the three under `resolved`

### Requirement: REQ-HND-003 Status reads the handoff
`specctx status` SHALL print the `current` task from `.ctx/current.json` when it names a task, else from the handoff when the file exists, and the count of `open_questions` from `.ctx/questions.json`.

Refs: REQ-CLI-001

#### Scenario: SCN-HND-003-1 Status line
- **WHEN** the handoff has one open question and current task `002/3.1`
- **THEN** `status` prints `current: 002/3.1` and `open_questions: 1`

#### Scenario: SCN-HND-003-2 Status after task start
- **WHEN** `task start 002/3.1` ran, and the handoff names no current task or does not exist
- **THEN** `status` prints `current: 002/3.1` in both cases
