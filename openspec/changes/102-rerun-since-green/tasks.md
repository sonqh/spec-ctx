## 1. Base of the rerun

- [ ] 1.1 Write `tests/gov/ci-green.test.ts` first, with `// Covers: REQ-GOV-033` and its six scenarios in a temp repository, and see it fail. Then write `scripts/ci-green.mjs` (design D2 to D5, D7, D8). [REQ-GOV-033] Verify: `bun run typecheck && bun test tests/gov/ci-green.test.ts`
- [ ] 1.2 Add the restore, base, and save steps to the `rerun` job of `.github/workflows/ci.yml` (design D1 and D6). Change `tests/action/rerun-job.sh` for the new base. Let it check the order of the steps, the key, and that the save step has no `if:`. [REQ-GOV-010] [REQ-GOV-033] Verify: `bash tests/action/rerun-job.sh && bun test tests/gov/ci-green.test.ts tests/gov/ci-parity.test.ts`

## 2. Close

- [ ] 2.1 Add the push rules to `CLAUDE.md` and a test of them to `tests/gov/ci-parity.test.ts`. Add the entry for change 102 under `## Unreleased` in `CHANGELOG.md`. Write `docs/verification/102.md` with the 23 runs of pull request #84. [REQ-GOV-034] Verify: `grep -q "^Change 102-rerun-since-green" CHANGELOG.md && node dist/cli.js lint tells --baseline 0 CLAUDE.md CHANGELOG.md docs/verification/102.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/verification/102.md && bun test tests/gov/ci-parity.test.ts`
- [ ] 2.2 Run the full CI steps on this machine and fix any failure that the change caused. [REQ-GOV-033] Verify: `bun run ci:local`
