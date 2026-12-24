## Why

This is step 5 of ADR-016. Several agents can build one plan, but a person must drive them. The owner asked for a very simple use.

- In the build of 098 the lead did 13 steps by hand for two agents. No text holds the steps.
- In the build of 096 the lead waited for an agent to stop, and two agents had nothing to do. The owner saw it first.
- In changes 093 to 098, 21 tasks closed while another lane could run beside them. Five changed a file that no line of their lane names. The lanes trust these lines, and nobody gets a warning.

## What Changes

- The `specctx-run` skill gets a second file, `lead.md`. The user says "run with 2 agents", and the agent leads the build to the archive stop (REQ-SKL-013). The plan question shows these words.
- `task done` warns about a changed file that its lane does not name, while another lane can run beside it (REQ-TASK-024).
- A worker runs again when the lead says so, not only the user (REQ-SKL-010).

The engine still starts and merges nothing.

## Job and measure

Coordination.

| Measure | Today | Target in the trial of step 6 |
| --- | --- | --- |
| Messages of the user from the plan approval to the archive question | 1 for 096, 0 for 098 with a lead that knew the steps | 0 with a new lead |
| Time from the close of a lane to the start of the agent that waits for it | 21 s once in 098 | Median of at most 60 s |
| Tasks with a parallel lane that change a file with no name | 5 of 21, 24 percent | At most 10 percent |
| Build time against the sum of the work | 0.74 for 098, 0.95 for 096 | At most 0.7, the stop rule of ADR-016 |

The third row counts the tasks that get the warning. The trial also reports the wider count of ADR-016, 29 percent here, and each permission prompt.

## Out of scope

- A new command or flag for the lead.
- A new name for the state `lanes_busy`.
- The three old alias skills, the README, and the version. They go with the release of 0.9.0.
