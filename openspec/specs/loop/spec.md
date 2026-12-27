# loop Specification

## Purpose
The closed loop of ADR-006. One read command names the next action from the files on disk. A fail file records every failed Verify run. A cap stops the loop and asks a human.

## Requirements

### Requirement: REQ-LOOP-001 Next command
`specctx next [--json] [--change <c>]` SHALL read the files and write none. `--json` prints one object with the sorted keys `action`, `attempt`, `change`, `command`, `human`, `max_attempts`, `reason`, `state`, `task`, `tasks`. `action` SHALL be one of `plan`, `cite`, `start`, `work`, `fix`, `repair`, `gate`, `archive`, `ask`, `stop`, `skill`. The human form prints `action:` first and ends with `next: <command>`.

Refs: ADR-017, REQ-CLI-007, REQ-LOOP-002, REQ-LOOP-023, REQ-LOOP-042

#### Scenario: SCN-LOOP-001-1 Closed enum
- **WHEN** `next --json` runs on a project in every state of the decision order
- **THEN** every `action` is in the list of eleven and every object has the ten keys in sorted order. No file under `.ctx/` changes except the index cache

#### Scenario: SCN-LOOP-001-2 Plan states
- **WHEN** no folder exists under `openspec/changes/` except `archive`, or the change files leave an artifact undone after the approval of REQ-LOOP-042, or `.openspec.yaml` names a schema other than `spec-driven`
- **THEN** `next` prints `action: plan` with `human: true` and the command `<run> new change <name>`, then `action: plan` with the step of REQ-LOOP-024 as the command, then `action: stop` with `state: planning_unsupported`

#### Scenario: SCN-LOOP-001-3 Task states
- **WHEN** planning is complete and the change moves through five states. First a task with no REQ. Then a `[x]` task with no evidence. Then a current task with no fail file. Then a current task with one fail file. Then an open task with no current task
- **THEN** `next` prints `cite` with `specctx query --change <c> --kind req`, then `repair` with `specctx task done <t>`, then `work` with `specctx task done <t>`. Then `fix` with `attempt: 1` and the reason of REQ-LOOP-006. Then `start` with `specctx task start <t>`

#### Scenario: SCN-LOOP-001-4 Finish states
- **WHEN** every task has `[x]` and evidence, and `.ctx/gate-log.jsonl` has no `ok: true` line after the newest evidence, then has one. Then an open question names a task of the change
- **THEN** `next` prints `gate` with `specctx gate --strict`, then `archive` with `human: true` and the command of REQ-LOOP-007 under `[loop] archive = "ask"`, or with `human: false` and `specctx archive <c> -y` under `"auto"`. Then `ask` with `human: true` and the question text as the reason, before the gate and the archive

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

### Requirement: REQ-LOOP-003 Loop config
`spec-ctx.toml` SHALL hold `[loop] max_attempts`, an integer of 1 or more with the default 3, and `[loop] archive`, `"ask"` or `"auto"` with the default `"ask"`. Another value SHALL exit 2 with the key name. `init` SHALL write both keys with a comment above each. `task done` and `next` SHALL use `max_attempts` for the cap. `next` SHALL set `human: true` on `archive` when the value is `"ask"`.

Refs: ADR-006, REQ-DIST-002, REQ-LOOP-001, REQ-LOOP-002

#### Scenario: SCN-LOOP-003-1 Defaults
- **WHEN** `spec-ctx.toml` has no `[loop]` section
- **THEN** `loadConfig` gives `max_attempts: 3` and `archive: "ask"`

#### Scenario: SCN-LOOP-003-2 Bad max_attempts
- **WHEN** `[loop] max_attempts` is `0`, `2.5`, or `"3"`
- **THEN** every command exits 2 with `loop.max_attempts must be an integer of 1 or more`

#### Scenario: SCN-LOOP-003-3 Bad archive
- **WHEN** `[loop] archive` is `"yes"` or `1`
- **THEN** every command exits 2 with `loop.archive must be "ask" or "auto"`

#### Scenario: SCN-LOOP-003-4 Init writes the section
- **WHEN** `specctx init` writes `spec-ctx.toml`
- **THEN** the file has `[loop]`, `max_attempts = 3`, and `archive = "ask"`, each key with a comment line above it, and the file parses to the defaults

### Requirement: REQ-LOOP-004 Weak Verify needs a citation
`specctx next` SHALL treat a `weak-verify` finding in the files of the change as a citation gap. It SHALL return `cite` with that task in `task` and the reason `weak-verify <task> at <file>:<line>`, before it returns `start` or `work` for any task.

Refs: REQ-LOOP-001, REQ-CHK-005

#### Scenario: SCN-LOOP-004-1 Cite before start
- **WHEN** planning is complete and the first open task of the change has Verify: `true`
- **THEN** `next --json` prints `action: cite`, the task ID in `task`, and a reason that starts with `weak-verify`

#### Scenario: SCN-LOOP-004-2 A real command clears the gap
- **WHEN** the same task line gets Verify: `bun test tests/a.test.ts`
- **THEN** `next --json` prints `action: start` for that task

### Requirement: REQ-LOOP-005 Plan stop in the engine
`handoff ask --change <c> "<text>"` SHALL store the active change folder that matches `<c>` as the `task` of the question, in place of the current task. A `<c>` with no active change SHALL exit 2. While that question is open, `next` SHALL return `ask` with `human: true` for the change. `handoff resolve` SHALL end the stop. No new state file.

Refs: REQ-HND-002, REQ-LOOP-001, ADR-006

#### Scenario: SCN-LOOP-005-1 Plan stop blocks the change
- **WHEN** planning of `002-ids` is complete and `handoff ask --change 002 "plan ready for 002-ids. Approve to start the tasks?"` runs
- **THEN** `.ctx/questions/` gains one open question file with `task: 002-ids`, and `next --json` prints `action: ask`, `human: true`, `task: null`, the question text as the reason, and the command `specctx handoff resolve <n> "<answer>"`

#### Scenario: SCN-LOOP-005-2 Resolve ends the stop
- **WHEN** the question of SCN-LOOP-005-1 is open and `handoff resolve <n> "yes"` runs, or `handoff ask --change 999 "x"` runs with no active change `999`
- **THEN** `next --json` prints the action of the next rule, such as `start`, and the unknown change exits 2 with no question written

### Requirement: REQ-LOOP-006 Fix reason
The reason of `next` for a failed Verify SHALL be `Verify failed (exit <e>): <line>`. `<line>` SHALL be the last line of the stderr tail that starts with `fail:`, `FAIL`, or `(fail)` after trimming. With no such line, it SHALL be the last non-empty line. With no non-empty line, it SHALL be `no output`.

Refs: REQ-LOOP-001, REQ-LOOP-002

#### Scenario: SCN-LOOP-006-1 Last fail line
- **WHEN** the newest fail file of the current task has the tail `$ bun test`, `fail: one`, `ok`, ` FAIL two`, `1 fail`
- **THEN** `next --json` prints `action: fix` with the reason `Verify failed (exit 1): FAIL two`

#### Scenario: SCN-LOOP-006-2 No fail line
- **WHEN** the tail is `first`, `last`, and an empty line
- **THEN** the reason ends with `: last`

#### Scenario: SCN-LOOP-006-3 Empty tail
- **WHEN** the tail is empty or holds only spaces
- **THEN** the reason ends with `: no output`

#### Scenario: SCN-LOOP-006-4 Bun failure tail
- **WHEN** the tail is a `bun test` failure: `(fail) adds [0.12ms]`, an `error:` line, ` 1 fail`, and `Ran 28 tests across 4 files.`
- **THEN** the reason ends with `: (fail) adds [0.12ms]`, and the attempt-cap question quotes the same line

#### Scenario: SCN-LOOP-006-5 Last of mixed prefixes
- **WHEN** the tail holds `FAIL one`, then `  (fail) two`, then `fail: three`, then `ok`
- **THEN** the reason ends with `: fail: three`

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
- **WHEN** every task is `[x]`, `next` returns `skill` or `gate`, also after a rejected archive, and `handoff ask --change 002 "May I rename a file later?"` gets the answer "yes"
- **THEN** the question has `stage: design` and refuses `--approve`, the same step comes back, and after the gate `next` returns `archive` with `human: true`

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

### Requirement: REQ-LOOP-009 Plan stop in next
Take a change with planning complete, no `[x]` task, no current task, and no open or approved newest `stage: plan` question (REQ-LOOP-015). After REQ-LEARN-002, `next` SHALL return `ask`, `human: true`, state `plan_stop`, and `specctx handoff ask --change <c> --plan "plan ready for <c>. Approve to start the tasks?"`. With two or more lanes, the text SHALL hold the score (REQ-LOOP-037). A question without `--plan` does not end the stop. No config switch.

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
- **WHEN** the plan of `002-ids` has five lanes, at most 2 run at the same time, and the longest chain has 4 of 6 tasks
- **THEN** the question is `plan ready for 002-ids. It has 5 lanes. At most 2 can run at the same time, and 4 of 6 tasks run one after the other. Approve to start the tasks?`. With one lane, or with no score, it has the text of SCN-LOOP-009-1. After a rejection, the new question has the new score

### Requirement: REQ-LOOP-011 Rerun line is not the gate
`next` SHALL judge the gate from the last line of `.ctx/gate-log.jsonl` whose `steps` is not exactly `["rerun"]`. The line counts only when `ok` is true and `strict` is true. A line without a `strict` key SHALL not count. A line from `gate --rerun` SHALL never count as a passing gate.

Refs: REQ-LOOP-001, REQ-CLI-009

#### Scenario: SCN-LOOP-011-1 Rerun after a failed gate
- **WHEN** every task has `[x]` and evidence, the last gate line has `ok: false`, and a later `rerun` line has `ok: true`
- **THEN** `next --json` prints `action: gate`

#### Scenario: SCN-LOOP-011-2 Rerun after a passing gate
- **WHEN** a passing gate line follows the newest evidence and a later `rerun` line has `ok: false`
- **THEN** `next --json` does not print `action: gate`

#### Scenario: SCN-LOOP-011-3 Non-strict pass
- **WHEN** every task has `[x]` and evidence, and the last gate line has `ok: true` and `strict: false` or no `strict` key
- **THEN** `next --json` prints `action: gate`

### Requirement: REQ-LOOP-012 Human tasks line
The human form of `next` SHALL print `tasks: none` for an empty list. Otherwise it SHALL print the IDs joined with a comma and a space. The JSON form SHALL not change.

Refs: REQ-LOOP-001

#### Scenario: SCN-LOOP-012-1 Empty list
- **WHEN** `next` runs without `--json` and no task is named
- **THEN** the output holds the line `tasks: none` and no line ends in a space

#### Scenario: SCN-LOOP-012-2 Several tasks
- **WHEN** `next` names the stale tasks `001/1.1` and `001/1.2`
- **THEN** the output holds the line `tasks: 001/1.1, 001/1.2`

### Requirement: REQ-LOOP-013 Repair needs a Verify command
`next` SHALL return `repair` for a ticked task without evidence only when the task line has a Verify command. A ticked task without one SHALL never get `repair`. When the baseline holds its `task-without-verify`, `next` SHALL skip it. Else the citation step returns `cite` for it.

Refs: REQ-LOOP-001, REQ-CHK-002

#### Scenario: SCN-LOOP-013-1 Baselined task without Verify
- **WHEN** a task is `[x]`, has no evidence and no Verify command, and the baseline holds `task-without-verify` for it
- **THEN** `next` does not name that task and moves to the next step

#### Scenario: SCN-LOOP-013-2 Task without Verify and no baseline
- **WHEN** a task is `[x]`, has no evidence and no Verify command, and the baseline does not hold it
- **THEN** `next` prints `action: cite` for it and never `repair`

#### Scenario: SCN-LOOP-013-3 Never repair without Verify
- **WHEN** a `[x]` task has no Verify command and the baseline holds only `done-without-evidence` for it
- **THEN** `next` prints `action: cite` for it and no `repair`

#### Scenario: SCN-LOOP-013-4 Ticked task with Verify still repairs
- **WHEN** a task is `[x]`, has a Verify command, and has no evidence
- **THEN** `next` prints `action: repair` with `task done <t>`

### Requirement: REQ-LOOP-014 Cap question closes with the task
A passing `task done` SHALL resolve the open attempt-cap question of that task with an answer that says Verify passed. `task done` SHALL write that question with `stage: "cap"`. It matches by `task` and stage `cap`, never by text. A question with no stage SHALL stay open. So SHALL a plan, design, or archive question. `next` SHALL not return `ask` for the task after it passes.

Refs: REQ-LOOP-002, REQ-HND-002

#### Scenario: SCN-LOOP-014-1 Cap question resolves on pass
- **WHEN** a task failed Verify at the cap, so one question with `stage: "cap"` is open, and a later `task done` passes
- **THEN** `task done` resolves that question with an answer that says Verify passed, and `next` no longer returns `ask` for the task

#### Scenario: SCN-LOOP-014-2 Other questions stay open
- **WHEN** a plan, design, or archive question is open for the change, or a plain `handoff ask` made a question with no stage, and `task done` passes
- **THEN** every one of these questions stays open

### Requirement: REQ-LOOP-015 Rejection holds the stop
A plan or archive question resolved with `--reject` SHALL keep `next` at that stop. The newest question decides: latest `asked_at`, then highest `n`, then a rejection. After REQ-LEARN-002, `next` SHALL return `ask` or `archive` with `human: true`. The reason names the rejection, `n`, and the answer. A rejected newest plan question SHALL hold after a task started. An open one SHALL print `--approve` and `--reject` in its command.

Refs: REQ-LOOP-007, REQ-LOOP-009

#### Scenario: SCN-LOOP-015-1 Rejected archive
- **WHEN** every task of `002-ids` has evidence and the gate passed, and a human resolves the archive question with `--reject "Not yet, review the notes"`. Then each review skill has a new record, and the gate passes again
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

### Requirement: REQ-LOOP-016 No verdict is no approval
A resolved plan or archive question with no `verdict` SHALL count as not approved at both stops. The human asks again. At the plan stop, a newest question with no verdict SHALL NOT override the started guard. A change with a `[x]` or current task does not stop again.

Refs: REQ-LOOP-015, REQ-LOOP-009, REQ-LOOP-007

#### Scenario: SCN-LOOP-016-1 Plan question with no verdict
- **WHEN** planning of `002-ids` is complete, no task has `[x]`, and `questions.json` holds a resolved plan question with no `verdict`
- **THEN** `next --json` prints `action: ask`, `human: true`, and `state: plan_stop`

#### Scenario: SCN-LOOP-016-2 Archive question with no verdict
- **WHEN** every task of `002-ids` has evidence, the gate passed, and `questions.json` holds a resolved archive question with no `verdict` after the newest evidence
- **THEN** `next --json` prints `action: archive` and `human: true`

#### Scenario: SCN-LOOP-016-3 A started change is not stopped again
- **WHEN** a task of `002-ids` has `[x]`, or a current task exists, and the newest plan question has no `verdict`
- **THEN** `next --json` does not print `state: plan_stop`

### Requirement: REQ-LOOP-017 Fail files stay out of git
When `task done` writes a fail file, it SHALL make sure `.ctx/evidence/.gitignore` has the line `*.fail-*.json`. It creates the file when absent and appends the line when absent. It SHALL keep every other line and its order. A write error SHALL not change the output or the exit code of `task done`.

Refs: REQ-LOOP-002

#### Scenario: SCN-LOOP-017-1 Ignore file created
- **WHEN** `.ctx/evidence/.gitignore` is absent and `task done 002/2.2` fails Verify
- **THEN** `.ctx/evidence/.gitignore` reads `*.fail-*.json` and a newline, and `git check-ignore` reports `.ctx/evidence/002/2.2.fail-1.json` as ignored

#### Scenario: SCN-LOOP-017-2 Ignore file kept
- **WHEN** `.ctx/evidence/.gitignore` holds `keep.json` with no final newline, or already holds `*.fail-*.json`, and `task done` fails Verify twice
- **THEN** the file holds `keep.json` first and `*.fail-*.json` once, and a second failure leaves it byte-identical

### Requirement: REQ-LOOP-018 Attempt window without a current task
When `.ctx/current.json` does not name the task, no fail file SHALL count toward its attempts. A failed `task done` for such a task SHALL first write `current.json` with only `started_at` and `task`, so its fail file is attempt 1 and later failures count. It SHALL replace a `current.json` that names another task. Fail files from another clone SHALL not raise the cap question.

Refs: REQ-LOOP-002, REQ-TASK-002

#### Scenario: SCN-LOOP-018-1 Fresh clone
- **WHEN** two fail files of `002/2.2` from another clone exist, no `.ctx/current.json` exists, and `task done 002/2.2` fails Verify
- **THEN** the new fail file has `attempt: 1`, `task done` writes no question, `.ctx/current.json` names `002/2.2`, and `next --json` returns `fix` with `attempt: 1`

#### Scenario: SCN-LOOP-018-2 Cap without task start
- **WHEN** no `.ctx/current.json` exists and `task done 002/2.2` fails Verify three times with `[loop] max_attempts = 3`
- **THEN** the third failure has `attempt: 3` and writes the cap question

#### Scenario: SCN-LOOP-018-3 Current task is another task
- **WHEN** `task start 002/2.1` ran and `task done 002/2.2` fails Verify
- **THEN** the fail file has `attempt: 1`, `.ctx/current.json` names `002/2.2` with no `bundle_chars` and no `verify`, and `next --json` returns `fix` for `002/2.2` with `attempt: 1`

#### Scenario: SCN-LOOP-018-4 Cycle time needs task start
- **WHEN** a failed `task done 002/2.2` with no `task start` wrote `current.json`, and a later `task done 002/2.2` passes
- **THEN** the evidence has no `started_at` and no `bundle_chars`, and after `task start` a pass copies both

### Requirement: REQ-LOOP-019 Purpose before archive
`next` SHALL not return `archive` for a change while the rule of `src/check/purpose.ts` reports `delta-without-purpose` for a delta of that change. It SHALL return `gate` with the command `specctx check --strict`. The `reason` SHALL name the delta file and tell the agent to add `## Purpose` before `## ADDED Requirements`.

Refs: REQ-LOOP-001, REQ-LOOP-007, REQ-CHK-011

#### Scenario: SCN-LOOP-019-1 Archive refused
- **WHEN** every task of `067-x` has `[x]` and evidence, the gate passed, and the delta of a new capability has no `## Purpose`
- **THEN** `next --json` prints `action: gate`, the command `specctx check --strict`, and a `reason` that names the delta file and `## Purpose`

#### Scenario: SCN-LOOP-019-2 Archive allowed
- **WHEN** the delta gains a `## Purpose` with one sentence
- **THEN** `next --json` prints `action: archive` again

### Requirement: REQ-LOOP-020 Commit config and the stop commits
`[loop] commit` SHALL take `"off"` or `"task"`, default `"off"`. Another value SHALL exit 2. `init` SHALL write the key. `specctx commit task <id>`, `commit plan <c>`, and `commit archive <c>` SHALL commit the paths of a done task, of a planned change, and of an archived change. The plan and archive forms SHALL print `left out: <path>` for each other changed path. A move counts as two paths. With `"off"` each SHALL print `commit: off`.

Refs: ADR-012, REQ-LOOP-003

#### Scenario: SCN-LOOP-020-1 Bad value
- **WHEN** `[loop] commit` is `"yes"`
- **THEN** every command exits 2 with `loop.commit must be "off" or "task".`

#### Scenario: SCN-LOOP-020-2 Plan commit
- **WHEN** `[loop] commit = "task"` and `specctx commit plan 070` runs with the change folder new and `src/b.ts` changed
- **THEN** `HEAD` has the subject `plan: 070-commit-per-task`, holds the change folder, a new `decisions/ADR-099-x.md`, and the session files, and `src/b.ts` stays out

#### Scenario: SCN-LOOP-020-3 Archive commit
- **WHEN** `[loop] commit = "task"`, the change sits under `archive/`, and `specctx commit archive 070` runs
- **THEN** `HEAD` has the subject `archive: 070-commit-per-task`, and `openspec/` and `.ctx/` are clean

#### Scenario: SCN-LOOP-020-4 Off
- **WHEN** `[loop] commit = "off"` and `specctx commit plan 070` runs
- **THEN** it prints `commit: off`, exits 0, and writes no commit

#### Scenario: SCN-LOOP-020-5 Retry a task commit
- **WHEN** the commit of `002/2.1` failed, the hook is gone, and `specctx commit task 002/2.1` runs
- **THEN** `HEAD` has the subject `002/2.1: <task text>` and holds the files of the task

#### Scenario: SCN-LOOP-020-6 Archive leaves stray files out
- **WHEN** the untracked `.claude/worktrees/w/a.txt` and a changed `src/c.ts` exist and `specctx commit archive 070` runs
- **THEN** neither is in `HEAD`, and the output holds `left out: .claude/worktrees/w/a.txt` and `left out: src/c.ts`

#### Scenario: SCN-LOOP-020-7 Plan names what it leaves out
- **WHEN** a backlog folder `openspec/backlog/070/` was moved into the change folder with `git mv`, `docs/plan.md` changed, and `specctx commit plan 070` runs
- **THEN** `HEAD` holds the change folder, and the output holds `left out: docs/plan.md` and `left out: openspec/backlog/070/proposal.md`, and `--json` lists both in `left_out`

### Requirement: REQ-LOOP-021 Next reopens a task whose Verify misses its requirement
When no task of the change is open, `next` SHALL run `verify-misses-req` on the change with the baseline applied, before the gate. For the first finding it SHALL return `repair`, the state `oracle_missing`, the task, and the command `task reopen <task> "verify-misses-req: <REQs>"`. The reason SHALL name the rule, the task, the REQs, and the hint.

Refs: REQ-LOOP-008, REQ-CHK-013

#### Scenario: SCN-LOOP-021-1 Repair before the gate
- **WHEN** every task of the change is ticked and one task has a `verify-misses-req` finding
- **THEN** `next --json` returns `action` `repair`, `state` `oracle_missing`, that task, and the reopen command, and after the reopen it returns `start` for the task

#### Scenario: SCN-LOOP-021-2 Baselined finding
- **WHEN** the finding of SCN-LOOP-021-1 is in `.ctx/baseline.json`
- **THEN** `next --json` does not return `oracle_missing`

### Requirement: REQ-LOOP-022 Native archive command
At the `archive` action `next` SHALL print the command `<run> archive <c> -y`, where `<run>` is `[cli] run`. The last line of `status` SHALL equal it. Neither SHALL name `[gate] openspec` or `SPECCTX_OPENSPEC` for the archive. The no-change plan stop prints `<run> new change <name>` the same way.

Refs: REQ-LOOP-001, REQ-LOOP-007, REQ-CLI-010, REQ-CLI-013

#### Scenario: SCN-LOOP-022-1 Native command
- **WHEN** `[cli] run` is `node dist/cli.js`, `[loop] archive` is `auto`, and every task has `[x]` and evidence after a passing gate
- **THEN** `next --json` has `action: archive` and `command: node dist/cli.js archive 001-x -y`, and the last line of `status` is `next: node dist/cli.js archive 001-x -y`

### Requirement: REQ-LOOP-023 Native planning state
`next` SHALL take the planning state from the files of the change. For `spec-driven` the artifacts are `proposal`, `specs`, `design`, and `tasks`. An artifact counts as done when its file exists. `specs` is `specs/**/*.md`. `design` and `specs` need `proposal`. `tasks` needs both. `skip_specs: true` in `.openspec.yaml` counts `specs` as done too. The state SHALL equal `status --json` of OpenSpec 2.2.0 on the goldens.

Refs: REQ-LOOP-001, ADR-011

#### Scenario: SCN-LOOP-023-1 Stages
- **WHEN** `next` reads a change with no file, then `proposal.md`, then `specs/cap/spec.md` too, then `design.md`, then `tasks.md`
- **THEN** the artifact states and `isPlanningComplete` equal the `status --change <c> --json` golden of OpenSpec 2.2.0 at each stage. Planning completes only at the last

#### Scenario: SCN-LOOP-023-2 Edges
- **WHEN** `specs/` holds only a non-Markdown file, then `specs/a/b/spec.md`, then no file under `skip_specs: true` with `proposal.md`
- **THEN** `specs` stays open for the first. It counts as done for the second and the third, so `design` is next for the third. Each equals the golden

#### Scenario: SCN-LOOP-023-3 No OpenSpec process
- **WHEN** `SPECCTX_OPENSPEC` names a script that writes a marker file under a temp dir. Then `new change`, `next` at each planning stage, `check --strict`, and `gate --strict` run
- **THEN** the marker file does not exist at the end, and `next` shows `state: planning` before the last artifact

### Requirement: REQ-LOOP-024 Planning step and schema
While planning is open, `next` SHALL print `action: plan` and a command `Write <path> of <c>, the <artifact> artifact. See the plan action of specctx-run.` for the first artifact in order whose needs have a file. `human` is true for the proposal, and false after the approval of REQ-LOOP-042. OpenSpec 2.2.0 names the same artifact. A schema other than `spec-driven` SHALL give `action: stop` and `state: planning_unsupported`.

Refs: REQ-LOOP-023, REQ-LOOP-001, REQ-LOOP-042

#### Scenario: SCN-LOOP-024-1 Step text
- **WHEN** `next --json` runs on a change with no file, then with `proposal.md` and its approval, then with `specs/` too
- **THEN** the commands are `Write proposal.md of <c>, the proposal artifact. See the plan action of specctx-run.`, then the same with `specs/<capability>/spec.md` and `specs`, then the same with `design.md` and `design`. Each artifact equals the one in `nextSteps[0]` of the golden

#### Scenario: SCN-LOOP-024-2 Unsupported schema
- **WHEN** `.openspec.yaml` says `schema: custom`, and `next --json` runs
- **THEN** `action` is `stop`, `state` is `planning_unsupported`, and the reason names `custom` and `spec-driven`

#### Scenario: SCN-LOOP-024-3 Complete planning
- **WHEN** all four artifacts exist and the tasks cite requirements
- **THEN** `next` goes on to the citation, start, and later rules, and prints no `state: planning`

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
With no current task of the change, `next` SHALL repair broken evidence before it picks a lane. For the earliest `[x]` task with a Verify command and `evidence-invalid` it returns `repair`, state `evidence_invalid`, and `specctx task reopen <t> "evidence-invalid" && specctx task done <t>`. With `verify-misses-req` too, REQ-LOOP-021 SHALL apply. REQ-LOOP-028 rules the rest. REQ-LOOP-008 SHALL skip such a task.

Refs: REQ-LOOP-008, REQ-LOOP-021, REQ-LOOP-028, ADR-015

#### Scenario: SCN-LOOP-027-1 Damaged evidence
- **WHEN** every task of `002-ids` is `[x]` and the evidence of 1.2 is not JSON
- **THEN** `next --json` prints `action: repair`, `task: 002/1.2`, `state: evidence_invalid`, and the command `specctx task reopen 002/1.2 "evidence-invalid" && specctx task done 002/1.2`

#### Scenario: SCN-LOOP-027-2 No loop on the gate
- **WHEN** every task is `[x]`, the files of 1.1 match its evidence, and its task line has a new Verify command
- **THEN** `next --json` does not print `action: gate`

#### Scenario: SCN-LOOP-027-3 No fail file
- **WHEN** `task reverify 002-ids` runs while 1.2 has `evidence-invalid`
- **THEN** it exits 1, and no `reverify.fail-<n>.json` exists

#### Scenario: SCN-LOOP-027-4 Before an open task
- **WHEN** 001 has `After: 002/1`, 002/2 has `After: 1, 001`, and the evidence of 002/1.1 is not JSON
- **THEN** plain `next` and `next --change 002` return the repair of 002/1.1

#### Scenario: SCN-LOOP-027-5 Not during a task
- **WHEN** 2.1 is the current task here, and the evidence of 1.1 is not JSON
- **THEN** `next` returns `work` for 2.1, and it returns the repair of 1.1 after 2.1 is closed

#### Scenario: SCN-LOOP-027-6 A Verify that misses the requirement
- **WHEN** the evidence of 1.1 is not JSON, and no test in its Verify covers its requirement
- **THEN** `next` returns the repair of REQ-LOOP-021, and never `task done` in one command with the reopen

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
Where `next` compares a time with the newest evidence of a change, it SHALL use, for each evidence file, `verified_at`, or `at` when absent. A record of a skill of the change counts too. The gate SHALL be due unless its time is after the newest of them. An archive question SHALL approve only when resolved after it. An equal time SHALL count as before.

Refs: REQ-LOOP-007, REQ-TASK-021, ADR-015, REQ-LEARN-003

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
- **WHEN** the gate passed and then a file under `.ctx/ran/` of the change is newer
- **THEN** `next` returns `gate` with `state: gate_due`

### Requirement: REQ-LOOP-029 Lanes and their order
A lane SHALL be the tasks of an active change that share one group number, with the ID `<change key>/<group>`. They run in order. A lane SHALL wait for all groups before it in the file. One line `After: <list>` between the group heading and its first task SHALL replace this default. An item is a group number, `<change>/<group>`, a change key, or `none`. In one plan, a closed task is one with a tick. REQ-LOOP-040 rules an item of another change.

Refs: ADR-016, REQ-TASK-001, REQ-LOOP-040

#### Scenario: SCN-LOOP-029-1 No label
- **WHEN** a plan has three groups and no `After:` line
- **THEN** group 2 waits for 1, and group 3 waits for 1 and 2

#### Scenario: SCN-LOOP-029-2 Two free lanes
- **WHEN** groups 2 and 3 hold `After: 1`, and group 4 holds no such line
- **THEN** 2 and 3 wait for 1 only, and 4 waits for 1, 2, and 3

#### Scenario: SCN-LOOP-029-3 None and another change
- **WHEN** group 2 holds `After: none`, and group 3 holds `After: 1, 007/2, 006`, and change 006 is in the archive
- **THEN** 2 waits for nothing, and 3 waits for 1 and `007/2`

#### Scenario: SCN-LOOP-029-4 Text in a task line
- **WHEN** a task line holds the text `After: 1`
- **THEN** the order of the lane does not change

#### Scenario: SCN-LOOP-029-5 No heading
- **WHEN** a `tasks.md` holds tasks 1.1 and 2.1 and no numbered heading
- **THEN** it has the lanes 1 and 2, and 2 waits for 1

### Requirement: REQ-LOOP-030 Files of a lane
The files of a lane SHALL be the paths that its task lines name in code spans, without the Verify command. A version number is no path. A span with `*` SHALL count as the folder before the first `*`, and as the whole project when no folder comes before it. Two lanes overlap when a path of one equals a path of the other or is a folder above it. A lane that names no path SHALL overlap with every lane.

Refs: REQ-IDX-009, ADR-016

#### Scenario: SCN-LOOP-030-1 Equal path and folder
- **WHEN** one lane names `src/a.ts`, one names `src/**`, and one names `docs/a.md`
- **THEN** the first two overlap, and the third overlaps with none

#### Scenario: SCN-LOOP-030-2 Similar names
- **WHEN** one lane names `src/git` and one names `src/github.ts`
- **THEN** they do not overlap

#### Scenario: SCN-LOOP-030-3 No path
- **WHEN** a lane names a path in its Verify command only, or names only `0.8.0`
- **THEN** it overlaps with every other lane

#### Scenario: SCN-LOOP-030-4 The whole project
- **WHEN** a lane names `*.md` or `**/x.ts`
- **THEN** it overlaps with every other lane

### Requirement: REQ-LOOP-031 Who holds a lane
Another place SHALL hold a lane when it runs or closed a task of the lane that is open here. A place is another worktree, or a branch that `HEAD` does not contain. A task closed there has a tick and valid evidence. It has the change folder, the number, and the cited requirements of the task here. Evidence older than the last reopen here SHALL not count. `next`, `task start`, and `lanes` SHALL use this one rule. It fetches and writes nothing.

Refs: ADR-004, ADR-016, REQ-IDS-008

#### Scenario: SCN-LOOP-031-1 A current task elsewhere
- **WHEN** a second worktree has 2.1 as its current task, not committed, and 2.1 is open here
- **THEN** that worktree holds lane 2

#### Scenario: SCN-LOOP-031-2 Progress from the base
- **WHEN** 1.1 is closed and committed, and three worktrees start from that commit
- **THEN** no place holds lane 1 for the others

#### Scenario: SCN-LOOP-031-3 A take-over that ended
- **WHEN** a crashed worktree still has 2.1 as its current task, and this worktree closed 2.1
- **THEN** no place holds lane 2, and 2.2 can start here

#### Scenario: SCN-LOOP-031-4 A reopen after the merge
- **WHEN** a branch closed 1.1, this worktree merged or squash merged it, and 1.1 opened again here
- **THEN** no place holds lane 1. After a true merge, this also holds in a new worktree from the commit with the open task

#### Scenario: SCN-LOOP-031-5 A tick with no evidence
- **WHEN** a branch holds a tick for 2.1 with no evidence file, and 2.1 is open here
- **THEN** that branch does not hold lane 2

#### Scenario: SCN-LOOP-031-6 Another plan with the same number
- **WHEN** an old branch closed a task 3.1 that cites other requirements
- **THEN** that branch does not hold lane 3. A branch that only added a file name to the line of 3.1 holds it

#### Scenario: SCN-LOOP-031-8 Broken evidence
- **WHEN** a branch holds a tick for 2.1, and its evidence file is not valid JSON or has exit 1
- **THEN** that branch does not hold lane 2, and `next` asks for no merge

#### Scenario: SCN-LOOP-031-7 Archived elsewhere
- **WHEN** another branch archived the change, and this worktree still has it as active
- **THEN** that branch closed each task, so it holds each lane that is open here

### Requirement: REQ-LOOP-035 State of a lane
Each lane SHALL have one state. `done`: this worktree closed each task. `merge`: another place holds it and committed all its open tasks. `running`: a place holds it, or it has the current task here. `waiting`: the order, the approval, a question, or an overlap. `ready`: the rest. An overlap counts with a `running` or `merge` lane of a change that is active here, and with a current task in any worktree. A change on another branch only SHALL hold nothing back.

Refs: REQ-LOOP-030, REQ-LOOP-031

#### Scenario: SCN-LOOP-035-1 From running to done
- **WHEN** a worktree starts the only task of lane 2, closes it with no commit, commits it, and this branch merges it
- **THEN** lane 2 here is `running`, then `running` with the reason `finished, not committed`, then `merge` with the branch, then `done`

#### Scenario: SCN-LOOP-035-2 Overlap between changes
- **WHEN** a lane of change 002 runs, and a lane of change 003 names the same file
- **THEN** the lane of 003 is `waiting` and names the other lane

#### Scenario: SCN-LOOP-035-3 An abandoned branch
- **WHEN** an old branch closed lane 2 of change 079, this worktree does not have 079, and lane 095/2 names the same file
- **THEN** 079 is in the list with its branch, and 095/2 is `ready`

#### Scenario: SCN-LOOP-035-4 No approval
- **WHEN** the plan of a change has no approval and no task of it started
- **THEN** each of its lanes is `waiting` for the plan approval

#### Scenario: SCN-LOOP-035-5 No path
- **WHEN** another lane runs, and a free lane names no path
- **THEN** it is `waiting`, and the reason says that its tasks name no file

#### Scenario: SCN-LOOP-035-6 Detached head
- **WHEN** a worktree on a detached `HEAD` committed all tasks of lane 2
- **THEN** lane 2 is `merge` with the commit

#### Scenario: SCN-LOOP-035-7 A change in planning
- **WHEN** a lane has `After: 006`, and change 006 has a proposal and no task
- **THEN** the lane is `waiting`

### Requirement: REQ-LOOP-032 Lanes command
`specctx lanes [--change <c>] [--json]` SHALL print one line for each lane of the active changes: ID, state, task count, title, and what holds it. The first line says how many can start. A `ready` line ends with its start command. A change of other places only gets one line. `--json` has keys `after`, `change`, `closed`, `files`, `id`, `state`, `title`, `total`, `where`, `why`. A plan here with no closed task gets its score (REQ-LOOP-037). An unread place gives a stderr line.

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
- **WHEN** the plan of 001-a has five lanes and no closed task. Its longest chain is lane 1, lane 2, and lane 5, and only lanes 1 and 2 share a file
- **THEN** one line after the lanes of 001-a gives both numbers. The next lines name the shared file for lane 2, and no common file for lane 5

#### Scenario: SCN-LOOP-032-8 No score
- **WHEN** a plan has one lane, or a task that is closed here or in another place, or `lanes --json` runs
- **THEN** the output has no score

### Requirement: REQ-LOOP-033 One place for a lane
`task start <task>` SHALL exit 1 when another place holds the lane, or when an overlap of REQ-LOOP-035 stops it. It SHALL leave the current task as it was. The message SHALL name the place, then `next`, then `--here`. Two starts at the same moment SHALL never both pass. `--here` starts the task in spite of this. A start that passes SHALL print one stderr line for each other running lane that holds files (REQ-LOOP-035). Stdout stays as in REQ-TASK-002.

Refs: ADR-003, ADR-016, REQ-LOOP-031

#### Scenario: SCN-LOOP-033-1 Held elsewhere
- **WHEN** a second worktree has the current task 095/2.1, and `task start 095/2.2` runs here
- **THEN** it exits 1, says to run `next` again, and names the worktree and `--here`. The current task here does not change

#### Scenario: SCN-LOOP-033-2 The same moment
- **WHEN** two worktrees run `task start 095/2.1` at the same moment, 20 times, and then start two lanes with one common file, 20 times
- **THEN** no round ends with two current tasks

#### Scenario: SCN-LOOP-033-3 Take over
- **WHEN** `task start 095/2.1 --here` runs while a crashed worktree has the task
- **THEN** it exits 0. After `task done`, `next` returns 2.2, and `task start 095/2.2` passes with no flag

#### Scenario: SCN-LOOP-033-4 A second start here
- **WHEN** this worktree has the current task and `task start` runs on it again
- **THEN** it exits 0 as before

#### Scenario: SCN-LOOP-033-5 The others
- **WHEN** lane 3 runs in another worktree, and `task start` of a task in lane 2 passes
- **THEN** stderr names lane 3, its place, and its files

#### Scenario: SCN-LOOP-033-6 Half a lane
- **WHEN** lanes 2 and 3 name one file, and another worktree closed 2.1 of lane 2 and has no current task
- **THEN** `task start` of 3.1 exits 1 and names lane 2

#### Scenario: SCN-LOOP-033-7 A damaged file
- **WHEN** the `.ctx/current.json` of another worktree is not valid JSON
- **THEN** it counts as no current task

#### Scenario: SCN-LOOP-033-9 A task number with three levels
- **WHEN** `task_pattern` allows 2.1.1, another worktree has that current task, and `task start` runs on it here
- **THEN** it exits 1

#### Scenario: SCN-LOOP-033-10 A refusal writes nothing
- **WHEN** this worktree holds lane 2, and `task start` of lane 3 is refused
- **THEN** `.ctx/current.json` is the same file as before, so lane 2 stays held for each other worktree

#### Scenario: SCN-LOOP-033-11 A damaged question file
- **WHEN** a question file here is not valid JSON, and `task start` runs
- **THEN** it exits 2 as `next` does, and names the file

#### Scenario: SCN-LOOP-033-8 An old branch
- **WHEN** a branch has a half done change that this worktree does not have, and no worktree runs it
- **THEN** `task start` prints no line for it

### Requirement: REQ-LOOP-034 Next lane
With no current task, the pick is the first open task of the first free lane here. `next` SHALL return it, unless REQ-LOOP-036 stops it. Nothing holds it. A lane with a task closed here comes first. With open tasks and no free lane, it SHALL return `stop`, `state: lanes_busy`. The change of the current task comes first. After a `lanes_busy` change or a question, `next` SHALL decide the next approved change. With no change here, the reason names each worktree with one.

Refs: REQ-LOOP-035

#### Scenario: SCN-LOOP-034-1 Two worktrees
- **WHEN** lanes 2 and 3 are free, and another worktree runs lane 2
- **THEN** `next` returns `start` with the first task of lane 3

#### Scenario: SCN-LOOP-034-2 The same lane goes on
- **WHEN** this worktree closed 3.1, and lanes 2 and 3 have open tasks and may run
- **THEN** `next` returns 3.2

#### Scenario: SCN-LOOP-034-3 Nothing free
- **WHEN** lane 4 waits for lane 2, which runs in a worktree, and for lane 3, which a branch closed
- **THEN** `next` returns `stop` with `state: lanes_busy`. The reason names the worktree, `git merge <branch>`, and `next` as the step after it

#### Scenario: SCN-LOOP-034-4 The next change
- **WHEN** change 002 is busy, change 003 has no approved plan, and change 004 has a ready lane
- **THEN** plain `next` returns a task of 004, also when the current task file names a closed task of 002. `next --change 002` returns `lanes_busy`. With no change 004, the reason says that 003 waits for its approval

#### Scenario: SCN-LOOP-034-5 One worktree and no label
- **WHEN** one change is active, its plan has no `After:` line, and no other worktree or branch has a part of it
- **THEN** `next` returns the task that 0.8.0 returns. The test covers a reopen in lane 1 while lane 2 is half done, tasks with no heading, and a baselined tick with no evidence

#### Scenario: SCN-LOOP-034-6 Next and start agree
- **WHEN** `next` returns `start` for a task in any state of these scenarios, and nothing changes after it
- **THEN** `task start` of that task passes

#### Scenario: SCN-LOOP-034-7 Human stops
- **WHEN** the change has an open question on the change, a rejected plan, or no approval
- **THEN** `next --change` returns the same stop as before, also when another place holds a lane

#### Scenario: SCN-LOOP-034-8 A plan that nobody committed
- **WHEN** a new worktree has no change, and another worktree has 001-a with no commit
- **THEN** `next` returns `plan` as before. The reason names 001-a and that worktree, and says to commit the plan there and merge it here

#### Scenario: SCN-LOOP-034-9 The shared path
- **WHEN** lane 3 names a file of lane 2, which runs in another worktree, and no other lane is free
- **THEN** the reason names the shared path and the worktree

#### Scenario: SCN-LOOP-034-10 The pick behind the stop
- **WHEN** `next` returns `merge_first`
- **THEN** `task next` prints the first task of the first free lane, as before

### Requirement: REQ-LOOP-036 Merge before a new lane
Before a lane with no closed task, `next` SHALL return `stop`, `state: merge_first`, when two or more lanes can start here and another worktree waits for them. It waits when its last `next` was plain and found no free lane, and no `task start` passed after it. Each lane comes after one that is closed here and open there. The stop SHALL not come again before a `task start` passes here. With no journal, nothing stops.

Refs: ADR-016, REQ-JRN-002, REQ-JRN-005

#### Scenario: SCN-LOOP-036-1 The build of 096
- **WHEN** worktrees a and b got `lanes_busy`, and worktree c closes lane 1, which opens lanes 2, 3, and 4
- **THEN** `next` in c returns `merge_first`. After the merge in a and b, the three worktrees take the three lanes

#### Scenario: SCN-LOOP-036-2 The reason
- **WHEN** `next` returns `merge_first`
- **THEN** the reason names the lanes that can start. For each waiting worktree it names the time of its `next` and `git -C <path> merge <branch>`, and says to run the agent there again. It says that a second `next` here goes on, and that `git worktree remove` ends the stop for an abandoned worktree

#### Scenario: SCN-LOOP-036-3 One agent alone
- **WHEN** no other worktree exists, or the main worktree has the plan and never ran `next`
- **THEN** `next` returns `start`

#### Scenario: SCN-LOOP-036-4 Run again
- **WHEN** `next` returned `merge_first`, nobody merged, and `next` runs again
- **THEN** it returns `start`, also after a refused `task start` and after `next --change`. When a `task start` passes, that lane closes, and two or more lanes can start again, `next` stops once more

#### Scenario: SCN-LOOP-036-5 Nothing to share
- **WHEN** only one lane can start, or two that name one file
- **OR WHEN** the waiting worktree can start one of them itself or merged the lane, or the lane here has a closed task
- **THEN** `next` returns `start`

#### Scenario: SCN-LOOP-036-6 Several changes
- **WHEN** change 001 gives `merge_first`, and change 002 has a free lane
- **THEN** plain `next` returns `merge_first`. An agent whose last command was `next --change 002` with `lanes_busy` does not wait for 001

#### Scenario: SCN-LOOP-036-7 No journal
- **WHEN** `SPECCTX_JOURNAL=0` is set here and an old journal file exists, or this process cannot write the journal here
- **OR WHEN** the journal there is off, damaged, or ends with a passed `task start` after the `next`
- **THEN** `next` returns `start`. A refused `task start` changes nothing

#### Scenario: SCN-LOOP-036-8 Work with no commit
- **WHEN** no commit here holds the closed lane, with any value of `[loop] commit`
- **THEN** the reason first says to commit it. When a waiting worktree finished a lane with no commit, the reason says to commit there before the merge. On a detached head the merge command takes the short commit

### Requirement: REQ-LOOP-037 Score of a plan
The score of a plan SHALL give the largest number of lanes that run at the same time, and the tasks of the longest chain. It assumes enough agents, and one step for each task. A lane starts when its order allows it and no running lane shares a file with it. An item of another change counts as done. The chain SHALL name each lane, and a file that it shares with the lane before it. An order that never ends SHALL give no score.

Refs: ADR-016, REQ-LOOP-029, REQ-LOOP-030

#### Scenario: SCN-LOOP-037-1 The plan of 096
- **WHEN** the score reads the archived plan of change 096
- **THEN** at most 2 lanes run at the same time, and the longest chain has 11 of 16 tasks

#### Scenario: SCN-LOOP-037-2 No After line
- **WHEN** a plan has three groups with two tasks each and no `After:` line
- **THEN** at most 1 lane runs at the same time, and the chain has 6 of 6 tasks and names the three lanes

#### Scenario: SCN-LOOP-037-3 A shared file
- **WHEN** lanes 2 and 3 wait for lane 1 only, and both name one file
- **THEN** they run one after the other, and the chain names the file. When two lanes held it back, the chain takes the one with the common file

#### Scenario: SCN-LOOP-037-4 A lane with no file
- **WHEN** one of two lanes with `After: none` names no file
- **THEN** at most 1 lane runs at the same time, and the chain says that the lane names no file

#### Scenario: SCN-LOOP-037-5 Another change and a circle
- **WHEN** a lane of change 001 has `After: 006`, a lane of it has `After: 001/1`, and in another plan two lanes wait for each other
- **THEN** the item 006 counts as done, 001/1 counts as group 1, and the second plan gets no score

#### Scenario: SCN-LOOP-037-6 The same as next
- **WHEN** three real worktrees run only `next` on a plan where lanes 2, 3, and 4 wait for lane 1
- **THEN** three lanes run at the same time, `next` in the main worktree returns `lanes_busy`, and the score is 3

### Requirement: REQ-LOOP-038 Files of a held lane
A place that holds a lane SHALL hold its paths in the plan here and those in the plan there, as two lists. A current task in another worktree SHALL hold the paths of its lane there, also when no task here matches it. When the task is closed here, it counts only when it started after the evidence here. In a change archived here it never counts. One overlap is enough. A list with no path overlaps all. REQ-LOOP-035 uses these lists.

Refs: ADR-016, REQ-LOOP-030, REQ-LOOP-031, REQ-LOOP-035

#### Scenario: SCN-LOOP-038-1 Two plans
- **WHEN** lane 1 names `src/red.ts` and lane 2 names `src/blue.ts` and `After: none`. Another worktree swapped the two paths and runs 1.1
- **THEN** `next` does not offer 2.1. `task start` of 2.1 exits 1 and names `src/blue.ts` and that worktree

#### Scenario: SCN-LOOP-038-2 No matching task
- **WHEN** another worktree runs a task on a file that lane 2 names here. The plan here lacks this task or cites other requirements for it. Its number can be 2.1 or another one
- **THEN** `task start` of 2.1 exits 1 and names the file and that worktree

#### Scenario: SCN-LOOP-038-3 A path added on a branch
- **WHEN** a branch closed lane 1 and added a path to its line, and lane 2 here names that path and `After: none`
- **THEN** lane 2 is `waiting`, and the reason names the path

#### Scenario: SCN-LOOP-038-4 No path in one plan
- **WHEN** the running lane names a path in one of the two plans and no path in the other
- **THEN** `task start` of each other lane exits 1

#### Scenario: SCN-LOOP-038-5 A reopen there
- **WHEN** 1.1 is closed and merged here, and the other worktree then reopens and starts it. Lane 2 here names the same file
- **THEN** `task start` of 2.1 exits 1. With a start there that is older than the evidence here, or with the change archived here, it exits 0

#### Scenario: SCN-LOOP-038-6 A change that is not here
- **WHEN** two worktrees have different plans of a change that is not here, and one runs a lane that only its plan has
- **THEN** `task start` here of a lane with the same file exits 1

### Requirement: REQ-LOOP-039 One place closes a task
`task done` SHALL exit 1 for an open task that another place runs or closed (REQ-LOOP-031), unless it is the current task here. It SHALL check this before the Verify command and again before it writes. After a refusal, the box is open and no evidence exists. The message SHALL name the place and `task start --here`. An overlap SHALL not stop `task done`. When it cannot read the lanes, it SHALL say so and go on.

Refs: ADR-016, REQ-LOOP-031, REQ-LOOP-033, REQ-TASK-003

#### Scenario: SCN-LOOP-039-1 Held elsewhere
- **WHEN** worktree A has the current task 1.1, and `task done` of 1.1 runs in worktree B, also with `--manual` for a task with no Verify command
- **THEN** it exits 1 in B and runs nothing. `task done` in A exits 0

#### Scenario: SCN-LOOP-039-2 No other holder
- **WHEN** no place holds the lane, and `task done` runs with no `task start` before it
- **THEN** it closes the task as before

#### Scenario: SCN-LOOP-039-3 A start during the Verify run
- **WHEN** another worktree starts the task while its Verify command runs here, and it is not the current task here
- **THEN** `task done` exits 1, the box stays open, and no evidence exists

#### Scenario: SCN-LOOP-039-4 The repair of next
- **WHEN** another worktree runs a lane with the file of 1.1, and the command of REQ-LOOP-027 reopens and closes 1.1 here
- **THEN** it exits 0, and the evidence of 1.1 is valid

### Requirement: REQ-LOOP-040 Proof before another change
An item of an `After:` line that names another change, or a lane of it, SHALL count as done in two cases. The change is archived here, or each task has a tick and valid evidence here. A task with no Verify command needs only the tick. Evidence is valid when it is not `evidence-invalid` (REQ-CHK-026). The reason of the wait SHALL name the first task with no valid evidence and `next --change`.

Refs: ADR-004, ADR-016, REQ-CHK-026, REQ-LOOP-029

#### Scenario: SCN-LOOP-040-1 A tick with no evidence
- **WHEN** 001 has `After: 002`, and the only task of 002, with a Verify command, has a tick and no evidence
- **THEN** 001 waits, and the reason names `002/1.1`. Plain `next` returns `repair` for `002/1.1` when 002 has an approved plan

#### Scenario: SCN-LOOP-040-2 The repair frees it
- **WHEN** `task done 002/1.1` then writes the evidence
- **THEN** `next` returns `start` for the task of 001

#### Scenario: SCN-LOOP-040-3 Broken evidence
- **WHEN** the evidence of `002/1.1` is not valid JSON or has exit 1
- **THEN** 001 waits as in the first scenario

#### Scenario: SCN-LOOP-040-4 No Verify command
- **WHEN** the only task of 002 has a tick and no Verify command
- **THEN** 001 does not wait

### Requirement: REQ-LOOP-041 A question holds its lane
An open question on a task SHALL hold that task, the later tasks of its lane, and the lanes that wait for it. One on a change holds the change. `next` SHALL give a task of another free lane, then of the next approved change, and its reason SHALL name each open question. With no other work it SHALL return the question. It SHALL not leave a current task whose files changed since its start, nor a change with an open archive question.

Refs: ADR-016, REQ-LOOP-034, REQ-LOOP-035

#### Scenario: SCN-LOOP-041-1 Another lane
- **WHEN** the current task 1.1 has an open question and no changed file, and lane 2 is free
- **THEN** `next` returns `start` with 2.1. The reason holds the number and the text of the question, and `lanes` shows lane 1 as `waiting` for it. After the answer, `next` returns 1.1

#### Scenario: SCN-LOOP-041-2 Nothing else to do
- **WHEN** lane 2 is closed, or it waits for lane 1, and the question on 1.1 is open
- **THEN** `next` returns `ask` with `state: question_open`, the text of the question, and the task 1.1

#### Scenario: SCN-LOOP-041-3 Changed files
- **WHEN** a file changed since the start of 1.1, and then 1.1 gets a question. A deleted file and a changed skill copy count too, and a lost diff base counts as a change
- **THEN** `next` returns `ask`, also when lane 2 or another change is free

#### Scenario: SCN-LOOP-041-4 Another change
- **WHEN** the plan question of 001 is open, and 002 has an approved plan
- **THEN** `next` returns a task of 002 and names the question of 001. `next --change 001` returns `ask`

#### Scenario: SCN-LOOP-041-5 An archive question
- **WHEN** the archive question of 001 is open, and 002 has an approved plan
- **THEN** `next` returns the question of 001, because new edits make its evidence stale

#### Scenario: SCN-LOOP-041-6 A question on a closed task
- **WHEN** the closed task 1.1 has an open question, lane 2 waits for lane 1, and lane 3 waits for nothing
- **THEN** `next` returns 3.1, and after lane 3 it returns the question

#### Scenario: SCN-LOOP-041-7 No step around the question
- **WHEN** a ticked task has an open question, and it has no evidence or a weak Verify. Lane 2 is free
- **THEN** `next` returns 2.1, and no `repair` and no `cite` for that task

#### Scenario: SCN-LOOP-041-8 A later task of the lane
- **WHEN** 1.2 has an open question, and 1.1 of the same lane is open
- **THEN** `next` returns 1.1, and `lanes` shows the lane as `running` after its start. After 1.1 `next` returns the question

#### Scenario: SCN-LOOP-041-9 Another worktree
- **WHEN** worktree w asked a question on 1.1 and went on with lane 2, and lane 3 is free
- **THEN** `next` here returns 3.1. `lanes` shows lane 1 as `waiting` and names w. A question with an answer in any worktree holds nothing

#### Scenario: SCN-LOOP-041-10 Another worktree asks at the end
- **WHEN** every task of 001 is closed here, and worktree w has an open question on 001 or on a task of it
- **THEN** `next` returns `stop` with `state: lanes_busy` before the review, the gate, and the archive. The reason holds the question, names w, and says how the stop ends

### Requirement: REQ-LOOP-042 Approval of the proposal
When a change has a proposal, a later artifact is missing, and its newest resolved plan question is no approval, `next` SHALL return `ask`, `human: true`, `state: plan_stop`, and `specctx handoff ask --change <c> --plan "proposal ready for <c>. Approve to write the spec and the tasks, and to build?"`. The plan skills come first. After the approval, REQ-LOOP-009 SHALL not stop again. A started change gets the stop only after a rejection.

Refs: ADR-016, REQ-LOOP-009, REQ-LOOP-024, REQ-LEARN-002

#### Scenario: SCN-LOOP-042-1 Proposal question due
- **WHEN** `002-ids` has only `proposal.md`
- **THEN** `next` returns `plan_stop` with the command for the proposal, and `question_open` after the command ran

#### Scenario: SCN-LOOP-042-2 One stop
- **WHEN** a human approves that question, and the agent writes the spec, the design, and the tasks
- **THEN** `next` returns each artifact with `human: false`, and then `start` with no other question

#### Scenario: SCN-LOOP-042-3 A rejection
- **WHEN** a human rejects that question with "smaller"
- **THEN** `next` returns `plan_stop`, the reason names the rejection and the answer, and a new question with an approval ends the stop. This also holds after an earlier approval and after a start

#### Scenario: SCN-LOOP-042-4 A finished plan
- **WHEN** all four artifacts exist and the change has no plan question
- **THEN** `next` returns the stop of REQ-LOOP-009, as before

### Requirement: REQ-LOOP-043 Files that keep lanes apart
`specctx lanes` SHALL end with a list of the paths that keep two open lanes of the changes here from running at the same time. The two have no order that still holds, and a task of each names the path. A line SHALL hold one path and these tasks. For a folder, the tasks that name it come first, then `with`, then those with a path in it. A last line names the lanes with no path. With `--change`, one of the two is in that change. `--json` has no list.

Refs: ADR-016, REQ-LOOP-030, REQ-LOOP-035

#### Scenario: SCN-LOOP-043-1 Two changes
- **WHEN** lane 1 of 001 and lane 1 of 002 are ready, and tasks 001/1.2, 001/2.1, and 002/1.1 name `src/cart.ts`
- **THEN** the first line says that 1 lane can start now, and the list has one line with `src/cart.ts` and the three tasks

#### Scenario: SCN-LOOP-043-2 A later group
- **WHEN** the shared task of 002 moves into a new group with `After: 001/2`, and the other task of 002 stays in its first group
- **THEN** 2 lanes can start now, and there is no list

#### Scenario: SCN-LOOP-043-3 A folder
- **WHEN** a task of 001 names `src/a.ts`, a task of 002 names `src/b.ts`, a task of 003 names `src/**`, and then a task of 004 names `*.md`
- **THEN** one line is `src  003/1.1 with 001/1.1, 002/1.1`, because 001 and 002 can run at the same time. The line of 004 has `the whole project`, its task, `with`, and the other tasks

#### Scenario: SCN-LOOP-043-4 No path
- **WHEN** one open lane names no path, and then a second one
- **THEN** the last line says that the lane runs alone, and then it names both lanes

#### Scenario: SCN-LOOP-043-5 No list
- **WHEN** one lane of the pair has no open task, or a third lane puts the two in order. The same holds for a change that only a branch has, and for `lanes --json`
- **THEN** there is no list

#### Scenario: SCN-LOOP-043-6 One change
- **WHEN** two lanes of 003 with `After: none` share a file, lanes of 001 and 002 share another one, and `lanes --change 003` runs
- **THEN** the list has only the file of 003. With `--change 002` it has only the other file, with the task of 001

#### Scenario: SCN-LOOP-043-7 A closed lane
- **WHEN** lane 3 waits for lane 2, and lane 2 waits for lane 1. Lane 2 has no open task, a task of lane 1 is open again, and lanes 1 and 3 share a file
- **THEN** the list has that file with the tasks of lanes 1 and 3. `check --strict` reports nothing, because the plan has its order
