## 1. The rule

- [x] 1.1 Add a test with `// Covers: REQ-GOV-034` to `tests/gov/ci-parity.test.ts` and see it fail. Then add the two rules to `CLAUDE.md`. Add the entry for change 102 under `## Unreleased` in `CHANGELOG.md`. [REQ-GOV-034] Verify: `grep -q "^Change 102-fewer-pushes" CHANGELOG.md && node dist/cli.js lint tells --baseline 0 CLAUDE.md CHANGELOG.md && bun test tests/gov/ci-parity.test.ts`
