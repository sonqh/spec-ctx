## 1. Retry

- [x] 1.1 Write `tests/lanes/worker.test.ts` first, with `// Covers: REQ-GOV-032` and its scenarios on fake functions, and see it fail. Then write `takeLane` in `tests/lanes/worker.ts` (design D1 to D3). [REQ-GOV-032] Verify: `bun run typecheck && bun test tests/lanes/worker.test.ts`
- [ ] 1.2 Use it in `tests/lanes/worktrees.test.ts` in place of the old one. Keep each assertion. [REQ-GOV-032] [REQ-LOOP-034] Verify: `bun run typecheck && grep -q worker.ts tests/lanes/worktrees.test.ts && bun test tests/lanes`

## 2. Close

- [ ] 2.1 Add the entry for change 101 under `## Unreleased` in `CHANGELOG.md`. Write `docs/verification/101.md` with the lost starts before and after, the time of the waits, and the number of cores, from at least 40 rounds each. [REQ-GOV-032] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md docs/verification/101.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/verification/101.md && bun test tests/lanes/worker.test.ts`
- [ ] 2.2 Run the full CI steps on this machine and fix any failure that the change caused. [REQ-GOV-032] Verify: `bun run ci:local`
