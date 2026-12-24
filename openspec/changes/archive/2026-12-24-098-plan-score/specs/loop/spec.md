## ADDED Requirements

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

## MODIFIED Requirements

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
