## 1. Facts of the other places

- [x] 1.1 Write the scenarios of REQ-LOOP-040, SCN-LOOP-031-8, and SCN-LOOP-027-4 to SCN-LOOP-027-6 in `tests/lanes/proof.test.ts` first and see the new behavior fail. Then use the one validity rule in `src/lanes/state.ts`, move the repair in `src/loop/next.ts` with the check for `verify-misses-req`, and fix the wait reason in `src/tasks/tasks.ts` (design D5 to D7). Add a writer of valid evidence to `tests/git/repo.ts` and use it in `tests/lanes/state.test.ts`, `tests/lanes/next.test.ts`, `tests/lanes/start.test.ts`, `tests/lanes/merge-first.test.ts`, and `tests/lanes/worktrees.test.ts`, and change no expected result. [REQ-LOOP-027] [REQ-LOOP-029] [REQ-LOOP-031] [REQ-LOOP-040] Verify: `bun run build && bun run typecheck && bun test tests/lanes tests/loop tests/check`
- [x] 1.2 Write the scenarios of REQ-LOOP-038 in `tests/lanes/drift.test.ts` first and see the new behavior fail. Then build the list of holds in `src/lanes/state.ts`, and name the place of a hold in `src/tasks/tasks.ts` and `src/cli/workflow.ts` (design D1 and D2). [REQ-LOOP-038] Verify: `bun run build && bun run typecheck && bun test tests/lanes`

## 2. The close

- [x] 2.1 Write the scenarios of REQ-LOOP-039 in `tests/lanes/done.test.ts` first and see the new behavior fail. Then add the check to `task done` in `src/cli/workflow.ts` (design D3 and D4). Name the new exit in `src/cli/help.ts` and `tests/fixtures/help-golden/pages.out`. Write valid evidence in `tests/cli/lanes.test.ts`, and set the time limit of `tests/tasks/reverify-bench.test.ts`. [REQ-LOOP-039] Verify: `bun run build && bun run typecheck && bun test tests/lanes tests/tasks tests/cli`

## 3. Records

- [ ] 3.1 Add the amendment of change 103 to `decisions/ADR-016-many-agents-one-repo.md`. It holds all rules of design D8, with the new order, the clock, the limits, and what each result decides. Add the entry under `## Unreleased` in `CHANGELOG.md`. Write `docs/verification/103.md` with the three examples before and after. [REQ-LOOP-038] [REQ-LOOP-039] [REQ-LOOP-040] Verify: `grep -q "^Change 103-lane-faults" CHANGELOG.md && node dist/cli.js lint tells --baseline 0 decisions/ADR-016-many-agents-one-repo.md CHANGELOG.md docs/verification/103.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/verification/103.md && bun test tests/lanes/drift.test.ts tests/lanes/done.test.ts tests/lanes/proof.test.ts`
- [ ] 3.2 Run the full CI steps on this machine and fix any failure that the change caused. [REQ-LOOP-038] Verify: `bun run ci:local`
