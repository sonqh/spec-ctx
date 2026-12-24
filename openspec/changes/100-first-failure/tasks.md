## 1. Report

- [x] 1.1 Add the four scenarios of REQ-VER-017 to `tests/gate/compare.test.ts` first, with the ID on its `Covers:` line, and see them fail. Add one case with the output shape of bun and one with the shape of vitest, from a run with `env -i PATH="$PATH" HOME="$HOME" CI=1 GITHUB_ACTIONS=true`. Then export the regular expression from `src/loop/fails.ts` and print the window in `src/gate/rerun.ts` (design D1 to D5). [REQ-VER-017] Verify: `bun run typecheck && bun test tests/gate tests/loop`

## 2. Close

- [ ] 2.1 Name the new block in the rerun section of `docs/reference.md`. Add the entry for change 100 under `## Unreleased` in `CHANGELOG.md`. Write `docs/verification/100.md` with the red run, and one forced red run through `gate --rerun` before and after. [REQ-VER-017] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md docs/reference.md docs/verification/100.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/verification/100.md && bun test tests/gate/compare.test.ts`
- [ ] 2.2 Run the full CI steps on this machine and fix any failure that the change caused. [REQ-VER-017] Verify: `bun run ci:local`
