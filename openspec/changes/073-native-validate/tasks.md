## 1. Goldens first

- [ ] 1.1 Write `scripts/record-validate-goldens.mjs` and the fixture repos under `tests/fixtures/validate/`, one failing and one passing repo for each rule of D3. Run the script once against the pinned OpenSpec 2.2.0 to save `expected.json` and `item-<id>.json`. Write `tests/validate/golden.ts` (the loader and the compare of D2) and `tests/validate/goldens.test.ts` for SCN-CHK-014-2 and SCN-CHK-014-3. [REQ-CHK-014] Verify: `bun run build && bun test tests/validate/goldens.test.ts && bun run typecheck`

## 2. The rules

- [ ] 2.1 Write `tests/validate/main-spec.test.ts` for SCN-CHK-015-1 to SCN-CHK-015-3 and SCN-CHK-014-1 on the spec fixtures. Add `src/validate/blocks.ts` and `src/validate/spec.ts` per D3 and D4. Export the fence mask from `src/check/length.ts`. [REQ-CHK-015] Verify: `bun run build && bun test tests/validate/main-spec.test.ts tests/check && bun run typecheck`
- [ ] 2.2 Write `tests/validate/delta.test.ts` for SCN-CHK-016-1 to SCN-CHK-016-4 on the delta fixtures. Add `src/validate/delta.ts` per D3. [REQ-CHK-016] Verify: `bun run build && bun test tests/validate/delta.test.ts && bun run typecheck`
- [ ] 2.3 Write `tests/validate/change.test.ts` for SCN-CHK-017-1 to SCN-CHK-017-3 and a whole-fixture compare against every `expected.json` and `item-<id>.json`. Add `src/validate/change.ts` and `src/validate/run.ts` per D3, D4, and D5. [REQ-CHK-017] Verify: `bun run build && bun test tests/validate && bun run typecheck`

## 3. Command and gate

- [ ] 3.1 Write `tests/validate/cli.test.ts` for SCN-CLI-012-1 to SCN-CLI-012-4, with a run on this repository. Add the `validate` command to `src/cli/commands.ts` and `src/cli/args.ts`, its row and page in `src/cli/help.ts`, and the new `gate` summary text per D5 and D7. Re-record `tests/fixtures/help-golden/help.out` and `pages.out` with `SPECCTX_HELP_RECORD=1`. Check the help text with `lint ste --baseline 0` and no disable. [REQ-CLI-012] Verify: `bun run build && bun test tests/validate/cli.test.ts tests/cli/help.test.ts tests/cli/help-path.test.ts && bun run typecheck`
- [ ] 3.2 Call the validator in the `validate` step of `src/cli/gate.ts` per D7. Update `tests/cli/gate.test.ts`, `tests/cli/gate-npx.test.ts`, `tests/cli/gate-length.test.ts`, and `tests/loop/gate-strict.test.ts` for SCN-CLI-004-1 to SCN-CLI-004-7. Fix the fixture repo of any other gate test that native validate fails. Run `tests/parity/run.sh` and confirm that no parity golden changes. [REQ-CLI-004] Verify: `bun run build && bun test tests/cli tests/loop tests/gov tests/baseline && bash tests/parity/run.sh && bun run typecheck`

## 4. Docs and record

- [ ] 4.1 Add the `validate` row and update the `gate` row, the `SPECCTX_OPENSPEC` row, and the `[gate] openspec` note in `docs/reference.md`. Add the CHANGELOG entry under `## Unreleased`. Write `docs/verification/073.md` with the golden count, the ported rules, the rules not ported, the help golden note, and D6. [REQ-CHK-014, REQ-CLI-012, REQ-CLI-004] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md docs/reference.md docs/verification/073.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation CHANGELOG.md docs/reference.md docs/verification/073.md`
