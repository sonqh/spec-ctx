# Tasks

## 1. Flag

- [x] 1.1 Write the scenarios of REQ-QRY-041 in `tests/query/direct-only.test.ts`, then add `--direct-only` to `context` in `src/graph/bundle.ts`, `src/cli/commands.ts`, `src/cli/args.ts`, and `src/cli/help.ts`. Record the help golden in `tests/fixtures/help-golden/help.out` and `tests/fixtures/help-golden/pages.out`. [REQ-QRY-041, REQ-QRY-015] Verify: `bun run build && bun run typecheck && bun test tests/query/direct-only.test.ts tests/query/context.test.ts tests/query/bundle.test.ts tests/cli/help.test.ts`

## 2. Docs

- [x] 2.1 Add the flag to `docs/reference.md` and `CHANGELOG.md`. Write `docs/verification/106.md` with the cards and characters of task 104/1.3 with and without the flag, and the note on the help golden. Run the full CI steps. [REQ-QRY-041] Verify: `node dist/cli.js lint tells --baseline 0 docs/reference.md CHANGELOG.md docs/verification/106.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/reference.md CHANGELOG.md docs/verification/106.md && bun run ci:local`
