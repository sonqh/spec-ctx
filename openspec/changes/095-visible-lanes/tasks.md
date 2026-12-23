## 1. Model and command

- [ ] 1.1 Write `tests/lanes/plan.test.ts` first with the scenarios of REQ-LOOP-029 and REQ-LOOP-030. Then parse the groups, the `After:` line, and the paths of a `tasks.md`, and compare two lanes, in `src/lanes/plan.ts` (design D1 to D3). It reads no git and no index. [REQ-LOOP-029] [REQ-LOOP-030] Verify: `bun run typecheck && bun test tests/lanes/plan.test.ts`
- [ ] 1.2 Write `tests/lanes/state.test.ts` first with the scenarios of REQ-LOOP-031 and REQ-LOOP-035, in temp git repos. Then write the rule for a held lane and the states in `src/lanes/state.ts` (design D5 and D6). Read the files of all branches with one call in `src/git/refs.ts`. [REQ-LOOP-031] [REQ-LOOP-035] Verify: `bun run typecheck && bun test tests/lanes/state.test.ts tests/git/refs.test.ts`
- [ ] 1.3 Write `tests/cli/lanes.test.ts` first with the scenarios of REQ-LOOP-032. Then add the command to `src/cli/commands.ts`, and add its flags and help row to `src/cli/args.ts` and `src/cli/help.ts`. Do the same for `task start --here`. Record the goldens under `tests/fixtures/help-golden/`. [REQ-LOOP-032] Verify: `bun run typecheck && bun test tests/cli/lanes.test.ts tests/cli/help.test.ts`

## 2. Check

After: 1

- [ ] 2.1 Write `tests/check/lanes.test.ts` first with the scenarios of REQ-CHK-027 and REQ-CHK-028. Then add the rules in `src/check/lanes.ts`, call them from `src/check/check.ts`, and add their levels and hints to `src/check/hints.ts` and `src/cli/commands.ts` (design D2 and D3). [REQ-CHK-027] [REQ-CHK-028] Verify: `bun run typecheck && bun test tests/check`

## 3. Next, start, and done

After: 1

- [ ] 3.1 Write `tests/lanes/start.test.ts` first with the scenarios of REQ-LOOP-033. Two processes start at the same moment, as SCN-LOOP-033-2 says. Then add the guard and `--here` to `src/cli/workflow.ts` (design D7 and D8). [REQ-LOOP-033] Verify: `bun run typecheck && bun test tests/lanes/start.test.ts tests/tasks`
- [ ] 3.2 Write `tests/lanes/next.test.ts` first with the scenarios of REQ-LOOP-034 and SCN-TASK-001-4. Then pick the lane in `src/loop/next.ts` and `src/tasks/tasks.ts`, and use the same pick for `task next` in `src/cli/workflow.ts` (design D9 and D10). [REQ-LOOP-034] [REQ-TASK-001] Verify: `bun run typecheck && bun test tests/lanes/next.test.ts tests/loop tests/tasks`
- [ ] 3.3 Change `tests/tasks/oracle-warn.test.ts` first to the scenarios of REQ-TASK-014. Then move the check in `task done` before the command, apply the baseline, and let it refuse, in `src/cli/workflow.ts` (design D12). The setup of `tests/loop/oracle-next.test.ts` closes such a task, so it ticks the box itself. [REQ-TASK-014] Verify: `bun run typecheck && bun test tests/tasks/oracle-warn.test.ts tests/loop/oracle-next.test.ts`

## 4. Learn from rework

After: none

- [ ] 4.1 Write `tests/stat/rework.test.ts` first with the scenarios of REQ-STAT-021. Then list the reasons in `src/stats/stats.ts` (design D11). [REQ-STAT-021] Verify: `bun run typecheck && bun test tests/stat`
- [ ] 4.2 Write `tests/skills/learn.test.ts` first with the scenarios of REQ-SKL-009. Then add the step to the `archive` bullet of `skills/specctx-run/SKILL.md` (design D11). Refresh the copies with `bun run build && node dist/cli.js init --skills --force`. [REQ-SKL-009] Verify: `bun run build && bun test tests/skills`

## 5. Close

- [ ] 5.1 Write `tests/lanes/worktrees.test.ts`. Three real worktrees run only `next` and the command that it prints, with no other input. They get three different lanes, and the last lane starts after the merges. Measure the time of `next` with ten unmerged branches. Fix what it finds. [REQ-LOOP-034] [REQ-LOOP-033] Verify: `bun run typecheck && bun test tests/lanes`
- [ ] 5.2 Write `tests/skills/lanes.test.ts` first with SCN-SKL-010-1. Then edit the `start` and `stop` bullets and the `tasks.md` part of `skills/specctx-run/SKILL.md`, and show the line in `schemas/spec-driven-ids/templates/tasks.md`. Refresh the copies with `bun run build && node dist/cli.js init --skills --force`. [REQ-SKL-010] Verify: `bun run build && bun test tests/skills tests/schema`
- [ ] 5.3 Document the lanes in `docs/reference.md`, and start with the flow of the user: approve the plan, open the worktrees, say run in each, merge. Then add the entry to `CHANGELOG.md`, and write `docs/verification/095.md` with the measures of the proposal. Fold the accepted amendment into the decisions of `decisions/ADR-016-many-agents-one-repo.md`. Drop the `next --change <c>` rule from `CLAUDE.md`. [REQ-LOOP-032] [REQ-LOOP-034] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md CLAUDE.md docs/reference.md docs/verification/095.md && bun test tests/gov tests/cli/lanes.test.ts tests/lanes/next.test.ts`
- [ ] 5.4 Run the full CI steps and fix any failure that the change caused. [REQ-LOOP-034] Verify: `bun run ci:local`
