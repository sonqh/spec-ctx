# Design

## Context

`next` and `lanes` tell each agent what it can do. Nothing tells the agent that leads what to do. The lead of the builds 094 to 098 used its own notes. `task done` knows the files that a task changed, and it does not compare them with the plan.

## Decisions

- D1 The steps of the lead go into `skills/specctx-run/lead.md`, not into `SKILL.md`. Only a lead reads the file, so a worker does not pay for it. `SKILL.md` is also at its limit of 60 lines (ADR-016).
- D2 There is no worker mode. An agent that gets the word "run" in its own worktree already is a worker. `next` hands out the lanes, and the handoff is out of git since change 094. ADR-016 asks for a worker mode that leaves the handoff to the lead. An amendment of ADR-016 drops it (ADR-016).
- D3 The user names the number of agents. With no number the agent works alone, as today. More agents cost more, so the choice stays with the user. The plan question shows the words, and the score gives the upper limit (ADR-016).
- D4 The lead takes no lane while others work. A lead with a lane of its own merges late, and the others wait. That was the fault of the build of 096. It takes the last lane, which waits for all others. `next` offers that lane to each worktree that has the other lanes, so the message to the agents excludes it. Until then it reads `lanes` and never runs `next`. A `next` with no free lane marks its worktree as one that waits, and then other agents stop for it (ADR-016).
- D5 The lead runs `git worktree` and `git merge` itself. This is an exception to the rule "Write no commit with git yourself", and `lead.md` says so. The engine gets no command for it, because it starts and merges nothing (ADR-003, ADR-016).
- D6 The warning is no refusal. The file is already changed, and often the change is right. It comes only when another lane can run beside this one. Lanes with an order are no risk. One agent alone on a plan with parallel lanes gets it too, because the plan is wrong for the next agent. It reads the plan and the diff of the evidence, with no call of git for other places (ADR-016).
- D7 The warning looks at the lane, not at the task. Two tasks of one lane never run at the same time, so a file that a later task names is no risk. The file of a lane that is closed here came with a merge, so it stays out (ADR-016).
- D8 After the last merge the lead runs `gate --rerun --base <commit of the plan>`. With no `--base` it would take each task since `main`. ADR-016 asks for the rerun after each merge. The amendment moves it to the last one, because the last lane and the archive gate follow (ADR-016).

## Lanes

- What must finish first? Nothing. The warning and the text do not need each other.
- Which groups are independent? Lane 1 is engine code and the test of it. Lane 2 is the skill.
- Who owns a file that two groups need? Lane 2 owns `src/assets.generated.ts`. No other lane needs it.
- Is one group enough? Yes, one agent can build it. The score is 3 of 4 tasks, above two thirds. The last lane has the documents and the CI run, which need the finished work, and lanes 1 and 2 have one task each. A smaller split gives no gain.

## Risks / Trade-offs

- A text cannot force a lead to merge at once. The stop `merge_first` and the trial of step 6 show if it does.
- Tools start agents in different ways. The file names the result and not a tool. The fallback is the user who says "run" in each worktree.
- A merge can bring together two lanes that pass alone and fail together. So the lead runs the rerun gate after the last merge, and the last lane runs the full CI.
- A new copy under `.claude/` is not in the task commit until git knows it. Task 2.1 adds it with `git add -N`. The cause is an older fault of `task done`, for a later change.
- An agent that stopped for good can hold a lane. The lead tells the user, and only the user decides on `--here`.
- The diff of the evidence leaves out `.claude/` and deleted files. The warning does not see them.
- A merge during a task can bring a file that the merged lane did not name. The warning then names it by mistake. `lead.md` forbids such a merge.
- The tests only show that the text exists. The trial must use a lead with no earlier context.
- The warning can name a generated file. The planner then adds it to the task line, which is right, because another lane can make it too.
