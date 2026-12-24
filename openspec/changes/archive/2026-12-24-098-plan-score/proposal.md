## Why

This is step 4 of ADR-016. The owner named the problem on 2026-12-23. The plan does not divide the work, so few agents can run at once.

- In 12 of the last 14 plans, no two lanes can run at the same time. Eleven of them are older than the `After:` line. The newest one, 097, is not.
- Nobody sees this at the plan stop. The question says only "plan ready".
- The build of 096 took 0.95 of its summed lane times. Early merges alone give 0.81 (change 097). The rest is in the plan.

## What Changes

- The CLI scores a plan (REQ-LOOP-037). The score has two numbers: the lanes that can run at the same time, and the tasks that must run one after the other.
- `lanes` prints the score of a plan that did not start. It names each lane of the longest chain, and the file that forces the wait, or that there is none (REQ-LOOP-032).
- The plan question holds the score, and the agent shows the lanes with it. So the owner sees the split before the approval (REQ-LOOP-009, REQ-SKL-012).
- The agent reads the lanes of the other changes before it plans. After `tasks.md` it reads the score, and splits again when the chain is long (REQ-SKL-012).

## Job and measure

Coordination.

| Measure | Today | Target |
| --- | --- | --- |
| Longest chain, as a part of all tasks. Median of the plans | 1.00 for 083 to 094. 0.91, 0.69, and 1.00 for 095 to 097 | At most 0.70 for 098 to 102, with no exception |
| Plans of 098 to 102 above two thirds that give a reason | None gives one | All, counted apart |
| Score of 096 against its replay with merges that take no time | 0.69 against 0.73 | At most 0.10 apart in the trial of step 6 |

ADR-016 measures the time of the longest lane, after a build. The planner needs a number before it. Step 6 measures both.

## Out of scope

- A block. The score never stops a plan. The owner decides.
- The worker mode, the lead mode, and the warning about unnamed files (step 5).
- The score in `--json`. Step 5 decides what an orchestrator reads.
