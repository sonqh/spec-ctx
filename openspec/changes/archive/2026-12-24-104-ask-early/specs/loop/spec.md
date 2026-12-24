## MODIFIED Requirements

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

## ADDED Requirements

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
