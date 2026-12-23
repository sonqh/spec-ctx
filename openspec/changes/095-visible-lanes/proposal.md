## Why

Agents on one project cannot see each other. This is step 3 of the order of work in ADR-016 and the core of issue #81.

- `task start` lets a second agent start a task that already runs in another worktree.
- `next` always returns the first open task, so three agents get one task.
- The plan of change 094 held a lane table that no command reads. The lead wrote three briefs by hand.
- The same planning fault came back. In 077 and 094, a Verify ran no test of the cited requirement. `task done` only warned.

## What Changes

The user opens a worktree for each agent and says "run".

- A group in `tasks.md` is a lane. It waits for all earlier groups, as today. One optional line, `After: 1`, frees it (REQ-LOOP-029).
- The files of a lane are the paths that its tasks already name. There is no new label for them (REQ-LOOP-030).
- `specctx lanes` shows who does what, from git and the files (REQ-LOOP-031, REQ-LOOP-032, REQ-LOOP-035).
- `next` gives each worktree a free lane, or says what it waits for (REQ-LOOP-034, REQ-TASK-001, REQ-SKL-010). `task start` refuses a task that another worktree has (REQ-LOOP-033).
- `check` finds a wrong `After:`, two free lanes with one file, and two changes that edit one requirement (REQ-CHK-027, REQ-CHK-028).
- `task done` refuses a Verify that runs no test of the cited requirement (REQ-TASK-014).
- `stats --change` lists why tasks opened again (REQ-STAT-021). For a fault that came twice, the archive question holds one proposed fix, a check before a rule (REQ-SKL-009).

## Job and measure

Coordination, and Proof for the last two items.

| Measure | Today | Target |
| --- | --- | --- |
| Different lanes that three worktrees get from `next` | 1 | 3 |
| One task started in two worktrees at the same moment | Allowed | Never |
| Hand-written briefs for three agents | 3 | 0 |
| Tasks that close with a Verify of no cited requirement | Allowed | Never |

## Out of scope

- The labels `Files:` and `Needs:`, and the flags `--ready` and `--busy`. ADR-016 holds the proposed amendment.
- The planner and its score (step 4). A worker mode and a lead mode (step 5).
- A store of lessons (ADR-013 stays rejected).
