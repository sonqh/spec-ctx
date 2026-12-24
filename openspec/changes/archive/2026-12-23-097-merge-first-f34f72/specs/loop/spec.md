## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: REQ-LOOP-034 Next lane
With no current task, the pick is the first open task of the first free lane here. `next` SHALL return it, unless REQ-LOOP-036 stops it. No place, order, or overlap holds it. A lane with a task closed here comes first. With open tasks and no free lane, it SHALL return `stop`, `state: lanes_busy`. The change of the current task comes first. After a `lanes_busy` change, `next` SHALL decide the next approved change. With no change here, the reason names each worktree with one.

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
- **WHEN** the change has an open question, a rejected plan, or no approval
- **THEN** `next` returns the same stop as before, also when another place holds a lane

#### Scenario: SCN-LOOP-034-8 A plan that nobody committed
- **WHEN** a new worktree has no change, and another worktree has 001-a with no commit
- **THEN** `next` returns `plan` as before. The reason names 001-a and that worktree, and says to commit the plan there and merge it here

#### Scenario: SCN-LOOP-034-9 The shared path
- **WHEN** lane 3 names a file of lane 2, which runs in another worktree, and no other lane is free
- **THEN** the reason names the shared path and the worktree

#### Scenario: SCN-LOOP-034-10 The pick behind the stop
- **WHEN** `next` returns `merge_first`
- **THEN** `task next` prints the first task of the first free lane, as before
