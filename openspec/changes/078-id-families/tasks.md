## 1. Config and scan

- [x] 1.1 Parse and validate `[[ids.kind]]` in `src/config.ts`, with the new test file `tests/index/kinds-config.test.ts`. Add `kinds` to `Config.ids`. Give one ConfigError line for each bad key. Reject every built-in kind name in any case. [REQ-IDX-016] Verify: `bun run typecheck && bun test tests/index/kinds-config.test.ts tests/config.test.ts`
- [x] 1.2 Scan declared kinds. Edit `src/index/types.ts`, `src/index/scan.ts`, `src/index/canonical.ts`, and `src/index/build.ts`. Export `definingKinds(cfg)` from `src/index/canonical.ts`. Build `ID_RE` and `ID_FULL` in the scanner context. Add the test file `tests/index/kinds-scan.test.ts` and the fixture repo `tests/fixtures/families-repo/` with `spec-ctx.toml`, `docs/spec/fr.md`, `docs/spec/amendments.md`, `bugs/BUG-0042.md`, `feedback/FB-007.md`, and `decisions/ADR-001-sample.md`, all with invented content. Build the tags in tests with `TAG` and `COVERS`. [REQ-IDX-017] Verify: `bun run typecheck && bun test tests/index/kinds-scan.test.ts tests/index/canonical.test.ts tests/index/scan.test.ts tests/index/determinism.test.ts`

## 2. Definition sites

- [x] 2.1 Report every second definition site. Add `src/check/sites.ts`. It finds an archived task file with `changeFolder`, so `[scan] changes` globs count. It also warns `kind-without-entry` for a declared kind with no entry. Edit `src/check/check.ts` to use it, to use `definingKinds(cfg)` in the `known` set, and to report `duplicate-task-id`. Edit `src/cli/commands.ts` to print the warning. Edit `src/check/hints.ts` and `src/baseline/baseline.ts`. Add the test files `tests/check/sites.test.ts`, `tests/check/dup-task.test.ts`, and `tests/check/kind-warning.test.ts`. Run the full suite and the parity diff, because `check` output changes. The goldens must hold. [REQ-CHK-022, REQ-CHK-023, REQ-CHK-024] Verify: `bun run typecheck && bun test tests/check/sites.test.ts tests/check/dup-task.test.ts tests/check/kind-warning.test.ts && bun test && bash tests/parity/run.sh && node dist/cli.js check --strict`

## 3. Retrieval

- [x] 3.1 Prove retrieval on the fixture repo with the new test file `tests/query/kinds.test.ts`. It runs `query`, `related`, `bundle`, `context`, and `check` on `tests/fixtures/families-repo/`. It holds one labelled task with an expected ID set. `context` must reach recall 1.0 on it. A gap in `src/graph/` gets a fix. Name the file here then. [REQ-IDX-018] Verify: `bun run typecheck && bun test tests/query/kinds.test.ts`

## 4. Close

- [x] 4.1 Document the feature in `docs/reference.md` under the config reference. Add the entry to `CHANGELOG.md` under `## Unreleased`. Write `docs/verification/078.md` with the build times before and after. Use 6 runs of `build` each and the median. Add the parity note and the case list of the definition site rule. [REQ-IDX-016] Verify: `bun test tests/index/kinds-config.test.ts && node dist/cli.js lint tells --baseline 0 docs/reference.md CHANGELOG.md docs/verification/078.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/reference.md CHANGELOG.md docs/verification/078.md`
