## Why

This change is the lesson `f34f72` of change 096. The owner saw the fault during the build, and the lead did not.

- Agent c closed lane 1, and that opened lanes 2, 3, and 4. `next` gave all three to agent c, one after the other.
- Agents a and b had stopped with `lanes_busy`. Nobody woke them, because agent c did not stop.
- The build took 0.95 of the summed lane times. The target was 0.7.

Why now: change 096 decided that the planner comes first after a missed target. This change asks for one exception. No plan removes this fault, because `next` gives every opened lane to the agent that opened it.

## What Changes

- `next` stops once before a new lane when two or more lanes can start here and an agent in another worktree waits for them (REQ-LOOP-036).
- The reason names one merge command for each waiting worktree. The user runs it and says "run" there.
- "run" in the first worktree always goes on, with or without a merge.
- `next` reads the run journal of the other worktrees to see who waits. Today only `report` may read it (REQ-JRN-005).

## Job and measure

Coordination.

| Measure | 096 | Target |
| --- | --- | --- |
| Lanes that one agent takes with no stop, while two or more can start and another agent waits for them | 4 | 0 |
| Replay of 096 with one minute for each merge | 0.95 | 0.81 |
| Stops when no other worktree asked for work | 0 | 0 |

The replay is an estimate. With merges that take no time it gives 0.73, and with two minutes 0.90. At about two and a half minutes for each merge the gain is gone. So this change alone does not reach 0.7. The planner must cut the longest chain. The next trial records the real wait for each merge.

## Out of scope

- The score of a plan (step 4 of ADR-016). It comes next.
- A shorter `lanes_busy` reason and the warning about unnamed files (step 5).
- A merge, a start, or a message by the engine (ADR-016 decision 11).
