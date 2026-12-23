## 1. Diff base

- [ ] 1.1 Write `tests/tasks/restart-base.test.ts` first, with `// Covers: REQ-TASK-022` and its four scenarios, in temp git repos like `tests/tasks/reopen-base.test.ts`. Run it and see SCN-TASK-022-1 and SCN-TASK-022-3 fail. Then add `carryBase` to `src/tasks/files.ts` and call it from `task start` in `src/cli/workflow.ts` (design D1 to D3). [REQ-TASK-022] Verify: `bun run typecheck && bun test tests/tasks/restart-base.test.ts tests/tasks/reopen-base.test.ts tests/tasks/files.test.ts tests/tasks/start.test.ts`

## 2. Warning

- [ ] 2.1 Add the three scenarios of REQ-TASK-023 to `tests/tasks/commit-left.test.ts` first, with their IDs on its `Covers:` line. Then add `changedLeft` to `src/git/commit.ts` and print the line from `taskCommit` in `src/cli/workflow.ts` (design D4 and D5). [REQ-TASK-023] Verify: `bun run typecheck && bun test tests/tasks/commit-left.test.ts tests/tasks/commit.test.ts tests/tasks/commit-git-rm.test.ts`
- [ ] 2.2 Name the new warning in the `work` step of `skills/specctx-run/SKILL.md`. Run `bun run build && node dist/cli.js init --skills --force` to refresh the copies. [REQ-TASK-023] Verify: `bun run build && bun test tests/skills tests/tasks/commit-left.test.ts`

## 3. Close

- [ ] 3.1 Add the entry for change 093 under `## Unreleased` in `CHANGELOG.md`. Write `docs/verification/093.md` with the steps of issue #65 before and after the fix. [REQ-TASK-022] [REQ-TASK-023] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md docs/verification/093.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/verification/093.md && bun test tests/tasks/restart-base.test.ts tests/tasks/commit-left.test.ts`
- [ ] 3.2 Run the full CI steps on this machine and fix any failure that the change caused. [REQ-TASK-022] [REQ-TASK-023] Verify: `bun run ci:local`
