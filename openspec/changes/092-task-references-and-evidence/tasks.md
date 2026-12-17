## 1. Local examples

- [ ] 1.1 Test two temporary checkouts, repeat adds and invalid paths. Implement catalog validation and the writer in `src/graph/references.ts`. [REQ-QRY-037] Verify: `bun test tests/query/references.test.ts`
- [ ] 1.2 Test pins, overloads, binary files and changed ranges. Resolve the blob and lines with bounded reads in `src/graph/excerpt.ts`. [REQ-QRY-038] Verify: `bun test tests/query/excerpt.test.ts`
- [ ] 1.3 Wire add and show into the CLI. Cover missing objects, source privacy, argument errors and lookup limits. [REQ-QRY-037] [REQ-QRY-038] Verify: `bun test tests/query/reference-cli.test.ts`
- [ ] 1.4 Extend the common bundle pass and expose the reference flags. Prove local parity, exact fits and omissions with the same fixtures for both commands. [REQ-QRY-039] Verify: `bun test tests/query/reference-budget.test.ts tests/query/context.test.ts`
- [ ] 1.5 Document the two checkout example in `docs/reference.md`. Exercise it with read counters, an unrelated file and the default budget. [REQ-QRY-037] [REQ-QRY-039] Verify: `bun test tests/query/reference-example.test.ts`

## 2. Reports

- [ ] 2.1 Build the contract and report validators in `src/verify/results.ts`. Test exact sets, ownership, version, run ID, limits and invalid paths. [REQ-VER-014] Verify: `bun test tests/verify/results.test.ts`
- [ ] 2.2 Add `src/verify/metrics.ts`. Test median, p95, boundary equality, drift, profile mismatch and invalid samples. [REQ-VER-015] Verify: `bun test tests/verify/metrics.test.ts`
- [ ] 2.3 Add a test adapter and run it through Verify. Cover skip, missing result, failing assertion, timeout and cleanup. [REQ-VER-014] [REQ-VER-015] Verify: `bun test tests/verify/result-run.test.ts`
- [ ] 2.4 Extend task close and strict checks. Prove fresh, stale, damaged and legacy records. Guard contract edits and manual close. [REQ-VER-016] Verify: `bun test tests/verify/result-evidence.test.ts`
- [ ] 2.5 Stage grouped results and protect publication. Exercise mixed and newly contracted tasks, two writers, a failed group, mutation and partial retry. [REQ-VER-016] Verify: `bun test tests/verify/result-reverify.test.ts`
- [ ] 2.6 Validate reports in the existing gate rerun path. Prove ordinary gate runs no command and rerun writes no evidence. [REQ-VER-014] [REQ-VER-016] Verify: `bun test tests/verify/result-rerun.test.ts`

## 3. Retrieval and release checks

- [ ] 3.1 Add result cards to the same budget pass. Test combined flags, trust, deterministic order, a failed retry and missing records. [REQ-QRY-040] [REQ-QRY-039] Verify: `bun test tests/query/result-cards.test.ts`
- [ ] 3.2 Document the adapter and replay the two worked examples on Node and Bun. Record parity, upstream validation and read counts in `docs/verification/092.md`. [REQ-QRY-040] [REQ-VER-015] Verify: `bun run ci:local`
