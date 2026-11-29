## 1. Rule

- [x] 1.1 Write `tests/check/verify-oracle.test.ts` for SCN-CHK-013-1 to SCN-CHK-013-5. Add `src/check/oracle.ts` per 072/D1, 072/D2, and 072/D4. Wire the rule into `check` in `src/check/check.ts`, the plain warnings and `checkText` in `src/cli/commands.ts`, `RULES` in `src/check/hints.ts`, `BASELINE_RULES`, and the two debt lists in `src/stats/stats.ts`, per 072/D3. Fix any older test that the rule breaks. [REQ-CHK-013] Verify: `bun run build && bun test tests/check/verify-oracle.test.ts && bun run ci:local`
- [x] 1.2 Write `tests/tasks/oracle-warn.test.ts` for SCN-TASK-014-1 and SCN-TASK-014-2. Run the rule for the closed task in `task done` of `src/cli/workflow.ts` per 072/D5. [REQ-TASK-014] Verify: `bun run build && bun test tests/tasks/oracle-warn.test.ts tests/tasks tests/cli && bun run typecheck`
- [ ] 1.3 Add the tests for SCN-LOOP-021-1 and SCN-LOOP-021-2 in `tests/loop/oracle-next.test.ts`. Add the step of 072/D6 to `src/loop/next.ts`. [REQ-LOOP-021] Verify: `bun run build && bun test tests/loop/oracle-next.test.ts tests/loop && bun run typecheck`

## 2. Docs and record

- [ ] 2.1 Name the rule in the `check` row, the `task done` text, and the `next` states of `docs/reference.md`. Add the CHANGELOG entry under `## Unreleased`. Write `docs/verification/072.md` with the counts of the proposal, run again on this repo after the change. [REQ-CHK-013, REQ-TASK-014, REQ-LOOP-021] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md docs/reference.md docs/verification/072.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation CHANGELOG.md docs/reference.md docs/verification/072.md`
