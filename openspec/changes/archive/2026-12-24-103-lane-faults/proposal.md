## Why

An independent review on pull request #85 found three faults in the lanes that changes 095 to 097 built. We ran each example on `main` and got the same result. No npm release has them yet.

1. **Two agents can edit one file.** Two worktrees have different task lines for one lane. Each reads only its own plan, so the overlap check misses the file of the other. In change 096, a builder added paths to a task line during the build.
2. **An agent can close a task that another one holds.** `task start` refuses it with exit 1. `task done` then runs and closes the task.
3. **A tick with no proof frees other work.** `After: 002` counts a tick with no evidence as done. On another branch, a broken evidence file counts too, and `next` asks for a merge.

ADR-016 says that a lane counts as done when each of its tasks has evidence.

## What Changes

- A place holds the files that its own plan names, and also those of the plan here (REQ-LOOP-038).
- `task done` refuses a task that another place runs or closed (REQ-LOOP-039).
- An item of another change needs valid evidence. `next` repairs broken evidence before it gives a lane (REQ-LOOP-040, REQ-LOOP-027, REQ-LOOP-029, REQ-LOOP-031).
- ADR-016 gets an amendment. The trial of step 6 comes before the lead mode and before release 0.9.0. The trial gets a control run. Change 099 waits for its result.

## Job and measure

Coordination.

| Measure | Today | Target |
| --- | --- | --- |
| The review's three examples that end with a wrong result | 3 | 0 |

## Out of scope

- A lock. The design names four cases that stay open.
- The trial itself, change 099, and any release.
- One owner for each change with no lanes. The trial does not compare that.
