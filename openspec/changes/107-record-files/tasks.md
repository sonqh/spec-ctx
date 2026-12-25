## 1. The scan

- [ ] 1.1 Skip the front matter, accept `Refs: none`, and add the key `code` in `src/config.ts` and `src/index/scan.ts`. Add `tests/index/records.test.ts`. [REQ-IDX-026, REQ-IDX-027, REQ-IDX-028] Verify: `bun run typecheck && bun run build && bun test tests/index/records.test.ts tests/index tests/check --timeout 30000 && bash tests/parity/run.sh`

## 2. Record

- [ ] 2.1 Document the key and the front matter in `docs/reference.md`. Add the entry under `## Unreleased` in `CHANGELOG.md`. Write `docs/verification/107.md`. Run the full CI steps. [REQ-IDX-026, REQ-IDX-027, REQ-IDX-028] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md docs/reference.md docs/verification/107.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/verification/107.md && bun run ci:local`
