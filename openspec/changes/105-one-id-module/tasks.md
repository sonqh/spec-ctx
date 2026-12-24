## 1. One module

- [x] 1.1 Add `src/ids/grammar.ts` with the ID patterns and no import. Make `src/adopt/plan.ts`, `src/check/check.ts`, `src/git/refs.ts`, `src/graph/deltas.ts`, `src/graph/path.ts`, `src/ids/ids.ts`, `src/index/scan.ts`, `src/init/init.ts`, `src/journal/report.ts`, `src/lanes/plan.ts`, and `src/tasks/tasks.ts` build their forms from it. Add `tests/ids/grammar.test.ts`. No behavior changes, so no golden and no present test changes. [REQ-IDX-025] Verify: `bun run typecheck && bun run build && bun test tests/ids tests/index tests/check tests/git tests/adopt tests/lanes tests/journal tests/init tests/tasks tests/query tests/cli/startup.test.ts && bash tests/parity/run.sh`

## 2. Record

- [ ] 2.1 Add the entry under `## Unreleased` in `CHANGELOG.md`. Write `docs/verification/105.md`. Correct the count of files in `openspec/changes/105-one-id-module/proposal.md`, and name the known miss of the test in `openspec/changes/105-one-id-module/design.md`. Run the full CI steps and fix each failure. [REQ-IDX-025] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md docs/verification/105.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/verification/105.md && bun run ci:local`
