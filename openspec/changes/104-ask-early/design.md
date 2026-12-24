## Context

`next` returns the first open question of a change before any other step, and plain `next` leaves a change only for `lanes_busy`. The lanes know the plan approval, but no other question.

## Decisions

- D1 A question is a stop of a lane, next to the approval, the order, and the overlap. `lanes`, `next`, and `task next` read the same list. A question on a closed task also holds the lanes after it. This follows ADR-016.
- D2 `next` never leaves a current task with changed files. A start of another task there drops the diff base, and the commit then loses these files (093). So the agent asks before the edit. A deleted file and a changed skill copy count as changed. With no diff base, `next` stays too.
- D3 An open archive question still stops plain `next`. An edit for another change makes the evidence stale, and that voids the approval (REQ-LOOP-026). This holds for the change that `next` reaches first or while it looks for work. A change with free work before it still goes on, as before. With `[loop] archive = "auto"` there is no such question.
- D4 Every project gets the proposal stop. A plan that is complete with no question keeps the old stop, so an active change of 0.8.0 goes on. No config key. This changes REQ-LOOP-024 before 0.9.
- D5 The owner no longer sees the lanes and their score with the plan question. The pull request shows the spec, and `lanes` shows the score. The owner accepted this with the proposal.
- D6 The records of the skills move from `src/learn/` to `src/loop/ran.ts`. The files under `.ctx/lessons/` go, and git keeps them. ADR-017 records the result of its stop rule.
- D7 This repository sets `[loop] archive = "auto"` and an empty `[skills] plan`. `CLAUDE.md` says when a plan needs the architect. This amends ADR-016.

## Lanes

One group. Tasks 1.1 to 1.3 all edit `src/loop/next.ts`, so a second agent would only wait.

## Risks / Trade-offs

- `task start` refuses no task for a missing approval, as in 0.8.0. The skill runs `next`, and `next` holds the stop.
- A wrong spec costs more, because the owner sees it with the code. The proposal must hold each choice that the owner cares about.
- An agent can work on two changes in one worktree while a question is open. Each task commits its own files, so the commits stay apart. With `[loop] commit = "off"` they mix, as two lanes do today.
