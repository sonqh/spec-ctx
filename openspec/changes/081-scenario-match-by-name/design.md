## Context

Upstream `diffScenarioNames` in `src/core/parsers/requirement-blocks.ts` compares scenario names with multiplicity. A name that appears N times on one side and M times on the other leaves max(0, N - M) unmatched. `validate` and `archive` both use it. The validator message reads `MODIFIED "<name>" omits scenario(s) the current spec still has: ...` (validator.ts lines 801 to 811 at commit 144692617240da9d96ccbb41eae320833e910074, present in every tag from v1.16.1 to v2.2.0). The native `scenarioDiff` today keys a scenario by `^SCN-[A-Z0-9]+-\d+-\d+` and takes a `retired` set. Change 076 added both. The `check` filter in `src/validate/findings.ts` hides the `drops retired` warning.

Safety facts, each checked on 2026-12-01:

- The 076 folder sits under `openspec/changes/archive/`. The validator skips `archive/`, so the revert cannot fail the old delta.
- The main spec holds SCN-DIST-002-11 to SCN-DIST-002-13 and the retitled scenarios. They need no change. A later MODIFIED block copies the current titles.
- No replay golden covers 076. The replay goldens end at change 075.

## Decisions

- D1 Match a scenario by its exact full title with the multiplicity rule of upstream. Case and interior whitespace count, as in `requirement-blocks.ts` lines 687 to 717. Delete the ID key, `SCENARIO_ID` use inside `scenarioDiff`, and the `retired` parameter. `scenarioIdOf` stays only if another caller needs it. This follows ADR-014 decisions 2 and 3.
- D2 Remove `dropMessage`, `isDropMessage`, the filter in `findings.ts`, and the `retired` set that `validateRepo`, `validateChange`, `validateDelta`, `mergeSpec`, and `src/archive/plan.ts` pass down. A missing scenario is an ERROR with the upstream message, so `check` and `archive` agree again. This follows ADR-014 decision 3.
- D3 `retiredIds()` in `src/check/check.ts` stays, with the `reused-id` rule for a retired scenario ID in an active change. It reads IDs only. Its requirement moves to REQ-GOV-002 as SCN-GOV-002-2, because REQ-CHK-021 goes. This creates no ADR.
- D4 REMOVED REQ-CHK-020 and REQ-CHK-021. Retire their IDs and the IDs of their scenarios (SCN-CHK-020-1 to 3, SCN-CHK-021-1 to 5). The REQ rows wait until after the archive, because `check` reports `reused-id` for a retired REQ that the main spec still holds. The lead adds them with `id retire REQ-CHK-020` and `id retire REQ-CHK-021` after the archive. This is a follow-up step of the archive stop. `docs/verification/081.md` lists it. The scenario rows may go in before, as in 076.
- D5 Add REQ-CHK-016 scenario SCN-CHK-016-6 and no new CHK requirement. The branch `feat/0.8-record-model` holds REQ-CHK-022 to REQ-CHK-025, and this change allocates none above them.
- D6 Two fixtures under `tests/fixtures/validate`: `delta-modified-scenario-retitled` and `delta-modified-retired-omitted`. Both join the rule `delta: scenario loss against the main spec` in `rules.json`. `node scripts/record-validate-goldens.mjs --record` writes `expected.json` for every fixture. It runs `npx` and needs the network, so the lead runs it. The record must leave the 37 old files unchanged. `docs/verification/081.md` notes the run, as the rules for goldens require.
- D7 Docs say that a retitle is a REMOVED block plus an ADDED block with a new ID. This follows ADR-014 decision 4.

## Risks / Trade-offs

- A scenario retitle now costs a new ID. Upstream has no better way, and the rule keeps C5 true.
- A repo that relied on the 0.7 warning gets an ERROR. 0.7.0 is not released, so no user feels it.
- The recorder needs the network. If it fails, the two fixtures wait and the C2 measure is open.
- The branch `feat/0.8-record-model` holds the old REQ-CHK-020 and REQ-CHK-021 text. A merge needs the same REMOVED blocks.
