# Design

## Context

`pickTask` in `src/tasks/tasks.ts` gives the first free lane to the agent that asks. `readLanes` in `src/lanes/state.ts` already reads the plan, the closed tasks, and the current task of each other worktree. It does not know whether an agent waits there. No file in git can tell a waiting agent from a worktree that never asked.

## Decisions

- D1 The stop is a `stop` action with the state `merge_first`. The action exists, so an older skill file prints the reason and stops, which is correct (ADR-006).
- D2 A worktree waits when the last plain `next` or passed `task start` in its journal is a `next` with the signal `no-free-lane`. `next --change` writes no such signal, because its agent may work on one change only. A later start replaces the fact with no cleanup (ADR-016).
- D3 The journal now feeds one decision. This replaces one sentence in decision 1 of ADR-009. The reader is one new file in `src/journal/`, so the read rule stays a test on a short list. `status`, `ran`, and `handoff ask` share the decision of `next`, so they see the same answer. The privacy limits stay. The amendment of ADR-016 holds this.
- D4 The stop comes once. Each `merge_first` writes the signal `merge-first`, with or without `--change`. After it, `next` returns `start` until a `task start` passes here. So "run" always goes on, also when the other worktree is abandoned or the merge went somewhere else. The engine does not need to know where a lane was merged (ADR-016).
- D5 With no journal here, or with `SPECCTX_JOURNAL=0`, `next` never stops, because it could not see that it stopped before. With no journal there, that worktree does not wait. A lost journal gives a missed stop, or one stop more (ADR-009).
- D6 The lanes count when each of them comes after a lane that is closed here and open there. One lane that the other worktree can start alone needs no merge (ADR-016).
- D7 It comes only before a lane with no closed task. A lane with a closed task goes on, because a second agent cannot take half a lane (ADR-016).
- D8 With several changes, `merge_first` of the first change wins over a free lane of a later one. Else the agent moves on and the other one stays asleep. `task next` still prints the pick of REQ-LOOP-034, which the stop does not change (ADR-016).
- D9 The merge runs in the other worktree, so the command is `git -C <path> merge <branch>`. With a detached head it takes the short commit. When `HEAD` here does not hold the closed lane, the reason first says to commit it. The check reads git, not the setting `[loop] commit` (ADR-012).
- D10 The count of lanes that can start moves from `src/cli/commands.ts` to `src/lanes/state.ts`. `lanes` and `next` then use one rule for two lanes with a common file (ADR-016).

## One lane is enough

The signal, the pick, and the reason depend on each other. The skill and the docs need the final text. Two agents would wait for each other. So the plan has one chain, and one agent builds it.

## Risks / Trade-offs

- Two runs of `next` with no change between them can differ. An agent that runs `next` again by itself skips the stop. The skill forbids that.
- An abandoned worktree, or a main worktree where the lead once ran `next`, looks like an agent that waits. The cost is one more "run" for each new lane. The reason names the time of the last `next` there, and says that `git worktree remove` ends it.
- Each stop needs a person or an orchestrator. A slow merge costs more than the stop saves.
- `next` reads the end of one more file for each other worktree, and only when two lanes can start. The limit is 10 ms more on this repository.
