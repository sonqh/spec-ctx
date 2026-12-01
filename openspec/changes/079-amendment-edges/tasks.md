## 1. Index

- [ ] 1.1 Read the edge lines. Edit `src/index/types.ts` to add `amends` and `supersedes` to `Entry`. Edit `src/index/scan.ts` to read the two lines in the block loop of `Refs:` and to join each target to `refs`. Add the test file `tests/index/amend-scan.test.ts`. Build the tags in it with `TAG` and `COVERS`. [REQ-IDX-019] Verify: `bun run typecheck && bun test tests/index/amend-scan.test.ts tests/index/scan.test.ts tests/index/determinism.test.ts tests/index/kinds-scan.test.ts`
- [ ] 1.2 Compute the current entry. Add `src/index/amend.ts` with one pure function that returns the `current` and `stale` maps, and add the test file `tests/index/amend-current.test.ts`. It covers a double amendment, a chain, a supersede, a supersede with an amendment of the successor, an archived edge, and a cycle that ends. [REQ-IDX-020] Verify: `bun run typecheck && bun test tests/index/amend-current.test.ts`

## 2. Check

- [ ] 2.1 Report the four defect cases. Add `src/check/amend.ts`. Edit `src/check/check.ts` to call it and `src/check/hints.ts` to add a hint for each rule. Add the test file `tests/check/amend.test.ts`. It runs each case of the design in a temp project and one clean project. [REQ-CHK-025] Verify: `bun run typecheck && bun test tests/check/amend.test.ts tests/check/hint.test.ts tests/check/sites.test.ts && node dist/cli.js check --strict`

## 3. Retrieval

- [ ] 3.1 Print the current text. Edit `src/graph/bundle.ts` for the label, the one body, and the `current` field of the JSON block. Edit `src/graph/related.ts` for the replace in the walk. Edit `src/graph/query.ts` for the omit and the query line. Add the test file `tests/query/amend.test.ts`. It builds its repositories in a temp dir. Run the full suite and the parity diff, because every card goes through `bundle()`. The goldens must hold. [REQ-QRY-031, REQ-QRY-032] Verify: `bun run typecheck && bun test tests/query/amend.test.ts && bun test && bash tests/parity/run.sh`
- [ ] 3.2 Prove the measure on the fixture. Edit `tests/fixtures/families-repo/docs/spec/fr.md`, `tests/fixtures/families-repo/docs/spec/amendments.md`, and `tests/fixtures/families-repo/labelled.json`. Edit `tests/query/kinds.test.ts` for the labelled test with an ID that must stay out and a stale marker that must not print. Edit `tests/index/kinds-scan.test.ts`, `tests/check/sites.test.ts`, and `tests/check/kind-warning.test.ts` only where the new entries change a count. No test leaves a `.ctx/` under the fixture. [REQ-QRY-031] Verify: `bun run typecheck && bun test tests/query/kinds.test.ts tests/index/kinds-scan.test.ts tests/check/sites.test.ts tests/check/kind-warning.test.ts && bun test`

## 4. Close

- [ ] 4.1 Document the feature in `docs/reference.md` under the ID kinds section. Add the entry to `CHANGELOG.md` under `## Unreleased`. Write the new file `docs/verification/079.md` with the build times before and after. Use 6 runs of `build` each and the median. Add the parity note and the case list of the check rules. [REQ-IDX-019] Verify: `bun test tests/index/amend-scan.test.ts && node dist/cli.js lint tells --baseline 0 docs/reference.md CHANGELOG.md docs/verification/079.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/reference.md CHANGELOG.md docs/verification/079.md`
