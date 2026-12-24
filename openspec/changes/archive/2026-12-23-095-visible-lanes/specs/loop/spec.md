## ADDED Requirements

### Requirement: REQ-LOOP-029 Lanes and their order
A lane SHALL be the tasks of an active change that share one group number, with the ID `<change key>/<group>`. They run in order. A lane SHALL wait for all groups before it in the file. One line `After: <list>` between the group heading and its first task SHALL replace this default. An item is a group number, `<change>/<group>`, a change key, or `none`. An item of an archived change counts as done. A closed task in this worktree is a task with a tick.

Refs: ADR-016, REQ-TASK-001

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
Another place SHALL hold a lane when it runs or closed a task of the lane that is open here. A place is another worktree, or a branch that `HEAD` does not contain. A task closed there has a tick and evidence. It has the change folder, the number, and the cited requirements of the task here. Evidence older than the last reopen here SHALL not count. `next`, `task start`, and `lanes` SHALL use this one rule. It fetches and writes nothing.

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

#### Scenario: SCN-LOOP-031-7 Archived elsewhere
- **WHEN** another branch archived the change, and this worktree still has it as active
- **THEN** that branch closed each task, so it holds each lane that is open here

### Requirement: REQ-LOOP-035 State of a lane
Each lane SHALL have one state. `done`: this worktree closed each task. `merge`: another place holds it and committed all its open tasks. `running`: a place holds it, or it has the current task here. `waiting`: the order, a missing approval, or an overlap. `ready`: the rest. An overlap counts with a `running` or `merge` lane of a change that is active here, and with a current task in any worktree. A change on another branch only SHALL hold nothing back.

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
`specctx lanes [--change <c>] [--json]` SHALL print one line for each lane of the active changes. It holds the ID, state, task count, title, and what holds it. The first line SHALL say how many can start now. A `ready` line ends with its start command. A change of other places only gets one line. `--json` prints the sorted keys `after`, `change`, `closed`, `files`, `id`, `state`, `title`, `total`, `where`, `why`. An unread place SHALL give one stderr line.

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
- **WHEN** this worktree has one change with four lanes, and two old branches hold two other changes with twelve lanes
- **THEN** the human form has the first line, four lane lines, and two lines that name the change, its branch, and its count of lanes. `--json` holds all 16 lanes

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
With no current task, `next` SHALL return the first open task of the first lane that is free here. No place holds it, and no order or overlap stops it. A lane with a task closed here comes first. With open tasks and no free lane, it SHALL return `stop`, `state: lanes_busy`. The change of the current task comes first. After a `lanes_busy` change, `next` SHALL decide the next approved change. With no change here, the reason SHALL name each worktree that has one.

Refs: REQ-LOOP-001, REQ-LOOP-035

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
- **WHEN** the change has an open question, a rejected plan, or no approval
- **THEN** `next` returns the same stop as before, also when another place holds a lane

#### Scenario: SCN-LOOP-034-8 A plan that nobody committed
- **WHEN** a new worktree has no change, and another worktree has 001-a with no commit
- **THEN** `next` returns `plan` as before. The reason names 001-a and that worktree, and says to commit the plan there and merge it here

#### Scenario: SCN-LOOP-034-9 The shared path
- **WHEN** lane 3 names a file of lane 2, which runs in another worktree, and no other lane is free
- **THEN** the reason names the shared path and the worktree
