## Context

A replay of the archived changes with a recorded diff answers what a plan must declare. It holds 152 tasks and 114 pairs of lanes inside one change.

| Question | Result |
| --- | --- |
| Tasks that change only files that their line names | 93 of 152, 61 percent |
| Pairs of lanes that changed a common file | 15 |
| Of these 15, pairs that also name a common path | 9, so the paths miss 40 percent |
| Pairs that name no common path | 81, and 75 of them changed no common file |
| Pairs that name a common path but changed no common file | 24 |

The paths are a useful filter and no proof. The author of a second list would likely forget the same files. So this change adds no label. The merge, the reverify, and the gate find what the paths miss.

The same replay tested three ways to guess a missing file from the history. None is good enough, so the plan holds none of them.

| Guess | Precision | Recall |
| --- | --- | --- |
| Files that changed together in past tasks | 0.11 to 0.50 | 0.02 to 0.04 |
| Files that past lanes changed and did not name | 0.06 to 0.30 | 0.02 to 0.05 |
| The files that past changes missed most often | 0.12 to 0.14 | 0.09 to 0.18 |

The reasons of the reopens are better data. The current evidence files hold 103 reopens with a reason. `stats` counts 284, because it adds the older copies. Two causes returned in a later change. A Verify ran no test of the cited requirement (077, 094). Changelog text broke a text rule (084, 087).

## Decisions

- D1 A lane is one numbered group of a `tasks.md`. Its ID is `<change key>/<group>`, such as `095/2`. A lane waits for all earlier groups of its change. This is the order of today, so an old plan keeps its meaning (ADR-016).
- D2 `After:` is one line under the group heading, before its first task. It replaces the default order of that lane. The values are group numbers of the same change, `<change>/<group>`, a change key, or `none`. An item after an archive counts as done. OpenSpec 2.2.0 `validate --all --strict` accepts the line, and its task list does not change (ADR-014).
- D3 The files of a lane are the code spans of its task lines that read as a path (REQ-LOOP-030). The index does not change. A lane that names no path overlaps with every lane, and the reason says so (ADR-016).
- D4 `Files:` is not needed, as the replay shows. `Needs:` goes too, at a small price. Two lanes that share a test device need an `After:`. That fixes one order and waits for the merge, not only for the device. The label can come back when a project reports that this costs time. This changes ADR-016.
- D5 One rule says who holds a lane: a place with a current or closed task that is still open here. `next`, `task start`, and `lanes` call one function for it, so a start never refuses what `next` returned. The rule also covers progress from the common base, a rebase, a merge, and an ended take-over. A reopen needs one addition: evidence older than the local reopen record does not count. For a worktree whose `HEAD` is in ours, only work with no commit counts (ADR-004).
- D6 The function reads the other worktrees and the unmerged branches through `src/git/refs.ts` of change 094. For a worktree it reads the files on disk, so work with no commit counts. For the branches it lists the folders and reads all files with one `git cat-file --batch`. It also reads the archive folder of each place. A branch with a change that is not active here holds nothing back. This repository has such a branch, `feat/0.8-record-model` with change 079 (ADR-016).
- D7 `task start` closes the race with no lock. It writes `.ctx/current.json` with a rename, and reads the other worktrees after that. When the rule or an overlap then finds another one, it puts the old file back and exits 1. Of two starts, the later write always sees the earlier one, so two never pass. Both can lose, and then each runs `next` again (ADR-003).
- D8 A crashed agent can hold a lane for ever. A human takes the task over with `task start <task> --here`. The refusal first says to run `next` again, because an agent that lost a race must not take over (ADR-016).
- D9 `next` keeps its ten keys and its ten actions. A plan with no `After:` line keeps the pick of today, and only the rule of D5 or an overlap with another lane can stop it. With no free lane, `next` returns `stop` with `state: lanes_busy`. The reason holds the exact `git merge` command for each finished branch. An installed skill already prints the reason and stops (REQ-LOOP-001).
- D10 Plain `next` first takes the change of the current task. When the first change has no free lane, it returns the decision of the next approved change. That can be a question or a gate. So agents spread over changes with no flag (ADR-016).
- D11 The learning loop has no store and no new command. The engine lists the reasons of this change and the 40 newest older ones. The fault of 077 is entry 25 when a reader looks from 094, so a list of 20 would hide it. For a fault that came twice, the agent proposes one fix at the archive stop. A check comes before a rule, because nothing fails when an agent skips a rule. This order comes from the skill `correct` of pstack. The human approves the fix with the archive. This changes ADR-016. ADR-013 stays rejected.
- D12 The first use of this order is in this change. The fault of 077 and 094 already had a check, but `task done` closed the task and only warned. Now `task done` refuses before it runs the command. A planning rule for this fault is not needed. `next` keeps its repair step for a box that a hand ticked (ADR-016).

The lanes of this change, with the new line in use:

| Lane | Waits for | Main files |
| --- | --- | --- |
| 1 Model and command | nothing | `src/lanes/`, `src/git/refs.ts`, `src/cli/commands.ts`, `src/cli/args.ts`, `src/cli/help.ts` |
| 2 Check | 1 | `src/check/`, `src/cli/commands.ts` |
| 3 Next, start, and done | 1 | `src/loop/next.ts`, `src/tasks/tasks.ts`, `src/cli/workflow.ts` |
| 4 Learn | nothing | `src/stats/stats.ts`, the archive step of the skill |
| 5 Close | all | tests with real worktrees, skill, docs, CI |

## Risks / Trade-offs

- The paths miss 40 percent of the real overlaps. Such a pair can start together, and the merge shows the conflict, as it does today. The lead still runs `task reverify` and the gate.
- Of 33 pairs that name a common path, 24 changed no common file. Such lanes wait with no need. A plan can name the path in one lane only.
- The answer for another machine is as old as the last `git fetch`. The reference says so.
- `next`, `status`, and `task start` now read git. `next` takes about 205 ms on this repository. The limit is 100 ms more with ten unmerged branches.
- When one branch changes the number or the cited requirements of a task, its lane there holds nothing here. Two agents can then build it. The plan must be on the common base before the worktrees start.
- After a squash merge, a reopen that another clone reads can still look held by the old branch. Delete the branch, or use `--here`.
- A project on 0.8.0 that ignored the warning now sees a refusal from `task done`. The changelog names it. An older ticked task and a baselined finding stay as they are.
- A bad rule makes each later plan worse. The human sees the exact text at the archive stop, and git can revert it.
