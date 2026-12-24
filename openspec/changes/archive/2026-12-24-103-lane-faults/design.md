## Context

`readLanes` in `src/lanes/state.ts` reads the plan of each other place, and it uses that plan only to find closed tasks. `overlapOf` then compares the paths of the plan here. The architect built a prototype of these decisions. It ends the three examples and the other cases of the plan review.

## Decisions

- D1 `readLanes` keeps one list of holds. A hold has a place, a lane, and the files of that lane in one plan. A held lane gives two holds. One has the paths here, and one has the paths there. The overlap check looks at each hold alone, because a joined list loses the case of a lane with no path (REQ-LOOP-030). This follows ADR-016.
- D2 A current task in another worktree gives a hold from the plan of that worktree. This also holds when no task here matches it, or when the change is not here. When the task is closed here, the hold counts only when `started_at` there is later than the evidence here. A change that is archived here closed all its tasks. So a crashed worktree holds nothing, and a reopened task does. This follows ADR-008 item 5.
- D3 `task done` refuses an open task that another place runs or closed, when it is not the current task here. It checks before Verify and again before it writes. The normal path has the current task, so it reads no other place. This follows ADR-016.
- D4 An overlap does not stop `task done`. The edits exist by then. `next` also prints the command `task reopen <t> && task done <t>`. A stop there deletes the evidence and leaves the task open. `--here` stays the one way to take a task over. This follows ADR-003.
- D5 One function decides if evidence is valid, `evidenceInvalid` in `src/check/integrity.ts`. The lanes and `merge_first` use it too. This follows ADR-004.
- D6 Only an item of another change needs evidence. In one plan, `next` repairs the tick before it gives a lane. This follows ADR-016.
- D7 The repair of broken evidence moves to a place after the current task and just before the pick of a lane. An earlier place replaces the current task when the repair fails, and its diff base is lost. Today it waits until the change has no open task. With D6 that gives a dead end: 001 waits for the proof of 002/1, and an open task of 002 waits for 001. The reason of the wait names `next --change`. This follows ADR-008 item 5.
- D8 The trial of ADR-016 step 6 comes before step 5, and it gets a control run. This follows ADR-016. Its rules:
  - One agent builds #61 and then #80. Then two agents build them at the same time.
  - Each run has its own clone from one commit, new sessions, and no branch of the other run. Model, tests, and reviewers are the same.
  - The clock runs from the first commit to the last archive, with reviews, repairs, and CI. The ratio leaves out the wait for the owner, which was 89 percent of the time for 095, 096, and 098. The report shows the total time next to it. This narrows the measure of ADR-016.
  - The run with one agent comes first. When one issue takes more than 70 percent of its time, the trial stops, because no tool can reach 0.7 then. Another pair of issues takes their place.
  - From 0.6 to 0.8, a second pair runs in the other order. The ratio is then the sum of both parallel times over the sum of both serial times.
  - Above 0.7, change 099 stops under the stop rule. At 0.7 or less, two changes at one time are worth keeping. Change 099 still needs a proof of its own.

## Lanes

One agent does the work. Tasks 1.1 and 1.2 edit one file, and 2.1 needs both.

## Risks / Trade-offs

- These cases stay open, because spec-ctx has no lock:
  - An agent adds a path to a task line after both agents started. The new path protects only later starts.
  - A worktree gives its running task a new number in its own plan.
  - After `--here`, both worktrees can close the task.
  - Another worktree starts the task between the second check and the write.
- A crashed worktree with an old plan can hold more files than before. `--here` and `git worktree remove` end this.
- Tests write evidence that holds only a time. They must write valid evidence. No expected result of such a test may change.
- The trial compares two changes at one time. It says nothing about lanes inside one change or about a lead.
