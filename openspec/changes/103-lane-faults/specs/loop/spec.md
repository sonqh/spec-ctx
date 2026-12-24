## MODIFIED Requirements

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

## ADDED Requirements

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
