# Tasks

## 1. Merge first

- [x] 1.1 Write `tests/journal/waiting.test.ts` first with SCN-JRN-002-4 and SCN-JRN-005-3, and extend `tests/journal/read-rule.test.ts`. Then add the signals `no-free-lane` and `merge-first` in `src/journal/note.ts`, fill them from `next` in `src/cli/commands.ts`, and add the reader `src/journal/waiting.ts`. [REQ-JRN-002] [REQ-JRN-003] [REQ-JRN-005] Verify: `bun run build && bun run typecheck && bun test tests/journal`
- [x] 1.2 Write `tests/lanes/merge-first.test.ts` first with the scenarios of REQ-LOOP-036 and SCN-LOOP-034-10. Then add the lanes that wait for a merge and the count of lanes that can start in `src/lanes/state.ts`, and use the count in `src/cli/commands.ts`. Give the branch of this worktree from `src/git/refs.ts`, and return `merge_first` from `src/loop/next.ts`. Change `src/tasks/tasks.ts` only as far as the pick must give its lane. [REQ-LOOP-036] [REQ-LOOP-034] Verify: `bun run build && bun run typecheck && bun test tests/lanes tests/loop tests/journal`

## 2. Close

- [ ] 2.1 Extend `tests/skills/lanes.test.ts` with SCN-SKL-010-2 first. Then name `merge_first` in the `stop` bullet of `skills/specctx-run/SKILL.md`. Refresh `src/assets.generated.ts`, `.claude/skills/specctx-run/SKILL.md`, and `.agents/skills/specctx-run/SKILL.md` with `bun run build && node dist/cli.js init --skills --force`. [REQ-SKL-010] Verify: `bun run build && bun test tests/skills`
- [ ] 2.2 Extend `tests/lanes/worktrees.test.ts` with SCN-LOOP-036-1 in three real worktrees and `SPECCTX_JOURNAL=1`. Each worker runs only `next` and the command that it prints. Measure `next` before and after. [REQ-LOOP-036] Verify: `bun run build && bun test tests/lanes/worktrees.test.ts`
- [ ] 2.3 Document the state in `docs/reference.md`, and say in its part on the journal that `next` reads it. Add the entry to `CHANGELOG.md`, and write `docs/verification/097.md` with the measures and the replay. Fold the amendment into `decisions/ADR-016-many-agents-one-repo.md`. [REQ-LOOP-036] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md docs/reference.md docs/verification/097.md && bun test tests/lanes tests/gov`
- [ ] 2.4 Run the full CI steps and fix any failure that the change caused. [REQ-LOOP-036] Verify: `bun run ci:local`
