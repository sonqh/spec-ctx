## MODIFIED Requirements

### Requirement: REQ-HND-002 Open questions
`.ctx/questions.json` SHALL hold a JSON list sorted by `n` of `{n, asked_at, task, text, status, answer?, resolved_at?, stage?, verdict?, drift_key?}`. `handoff ask "<text>"` SHALL append an open question with the next `n`, the current task, and the time. `handoff resolve <n> "<answer>"` SHALL resolve question `n` with the answer and the time. A command SHALL migrate an old `handoff.md` before the first write of `questions.json`, and read it for nothing else.

Refs: ADR-006, REQ-LOOP-028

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

### Requirement: REQ-HND-004 Verdict on plan and archive questions
`handoff resolve <n> --approve|--reject "<answer>"` SHALL store `verdict: approved` or `verdict: rejected`. For a question with `stage: plan`, `stage: archive`, or `stage: drift`, a resolve with neither flag, or with both, SHALL exit 2 and print one line that names `--approve` and `--reject`. The question stays open. Questions of other stages SHALL resolve as before and store no verdict.

Refs: REQ-HND-002, REQ-LOOP-007, REQ-LOOP-009, REQ-LOOP-028

#### Scenario: SCN-HND-004-1 Approve and reject
- **WHEN** an open question has `stage: plan`, and `handoff resolve 1 --approve "yes"` runs. Then an open question 2 has `stage: archive`, and `handoff resolve 2 --reject "Not yet, one task is weak"` runs
- **THEN** question 1 stores `verdict: approved`, question 2 stores `verdict: rejected`, and both closed with their answers

#### Scenario: SCN-HND-004-2 A plain resolve exits 2
- **WHEN** an open question has `stage: plan`, `stage: archive`, or `stage: drift`, and `handoff resolve <n> "yes"` runs, or runs with both flags
- **THEN** it exits 2, stderr is one line that names `--approve` and `--reject`, and the question stays open

#### Scenario: SCN-HND-004-3 Other stages unchanged
- **WHEN** an open question has `stage: design`, `stage: reverify`, or no stage, and `handoff resolve <n> "redis"` runs
- **THEN** it exits 0, the question closes, and it stores no `verdict`
