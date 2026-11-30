## 1. Config and scan

- [ ] 1.1 Parse and validate `[[ids.family]]` in `src/config.ts`, with the new test file `tests/index/families-config.test.ts`. Add `families` to `Config.ids`. Give one ConfigError line for each bad key. [REQ-IDX-016] Verify: `bun run typecheck && bun test tests/index/families-config.test.ts tests/config.test.ts`
- [ ] 1.2 Scan declared families. Edit `src/index/types.ts`, `src/index/scan.ts`, `src/index/canonical.ts`, and `src/index/build.ts`. Add the test file `tests/index/families-scan.test.ts` and the fixture repo `tests/fixtures/families-repo/` with `spec-ctx.toml`, `docs/spec/fr.md`, `docs/spec/amendments.md`, `bugs/BUG-0042.md`, `feedback/FB-007.md`, and `decisions/ADR-001-sample.md`, all with invented content. Build the tags in tests with `TAG` and `COVERS`. [REQ-IDX-017] Verify: `bun run typecheck && bun test tests/index/families-scan.test.ts tests/index/canonical.test.ts tests/index/scan.test.ts tests/index/determinism.test.ts`

## 2. Definition sites

- [ ] 2.1 Report every second definition site. Add `src/check/sites.ts`. Edit `src/check/check.ts` to use it, to put the declared kinds in the `known` set, and to add `duplicate-task-id`. Edit `src/check/hints.ts` and `src/baseline/baseline.ts`. Add the test files `tests/check/sites.test.ts` and `tests/check/dup-task.test.ts`. Run the full suite and the parity diff, because `check` output changes. [REQ-CHK-022, REQ-CHK-023] Verify: `bun run typecheck && bun test tests/check/sites.test.ts tests/check/dup-task.test.ts && bun test && bash tests/parity/run.sh && node dist/cli.js check --strict`

## 3. Allocation and retrieval

- [ ] 3.1 Allocate for a family. Edit `src/ids/ids.ts`, the `id new` error in `src/cli/workflow.ts`, and the `id new` text in `src/cli/help.ts`. Record `tests/fixtures/help-golden/help.out` and `tests/fixtures/help-golden/pages.out` with `SPECCTX_HELP_RECORD=1`. Add the test file `tests/ids/families.test.ts`. [REQ-IDS-007] Verify: `bun run typecheck && bun test tests/ids/families.test.ts tests/ids/new.test.ts tests/cli/help.test.ts && bash tests/parity/run.sh`
- [ ] 3.2 Prove retrieval on the fixture repo with the new test file `tests/query/families.test.ts`. It runs `query`, `related`, `bundle`, `context`, and `check` on `tests/fixtures/families-repo/`. A gap in `src/graph/` gets a fix. Name the file here then. [REQ-IDX-018] Verify: `bun run typecheck && bun test tests/query/families.test.ts`

## 4. Close

- [ ] 4.1 Document the feature in `docs/reference.md` under the config reference. Add the entry to `CHANGELOG.md` under `## Unreleased`. Write `docs/verification/078.md` with the build times before and after. Use 6 runs of `build` each and the median. Add the help golden note and the case list of the definition site rule. [REQ-IDX-016] Verify: `bun test tests/index/families-config.test.ts && node dist/cli.js lint tells --baseline 0 docs/reference.md CHANGELOG.md docs/verification/078.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/reference.md CHANGELOG.md docs/verification/078.md`
