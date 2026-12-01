## Context

ADR-014 sets the contract C1 to C7 and the weekly test. Four recorder scripts record the goldens of the pinned 2.2.0 and have no compare mode. REQ-GOV-015 and `scripts/no-openspec.sh` keep the default CI path free of OpenSpec. Change 082 added the opt in `[gate] openspec`.

## Decisions

- D1 The contract lives in `spec-governance`. It already holds REQ-GOV-015 and the README rules. Two pairs of requirements merged: the page (REQ-GOV-021) and the workflow (REQ-GOV-025). The dropped IDs 026 and 027 never reached a main spec, so task 5.1 lists them in `decisions/retired-ids.md`. This follows ADR-014.
- D2 `scripts/upstream-lib.mjs` parses `--compare --version <v>` and builds the command. `SPECCTX_UPSTREAM_CMD` replaces the `npx` call in compare mode only. `--record` refuses it. The name differs from `SPECCTX_OPENSPEC` of REQ-DIST-021. This follows ADR-014.
- D3 `tests/gov/no-openspec-wire.test.ts` names `scripts/upstream-lib.mjs` and `scripts/upstream-check.mjs` as allowed callers. REQ-GOV-015 says so. `upstream.yml` runs node scripts and `npm view` only, so it stays off the list. This follows ADR-011.
- D4 Compare builds the object that `--record` writes and diffs it in memory. It ignores the `openspec` field of each `expected.json`. Only the replay set skips the cases of `known-diffs.json`. This follows ADR-014.
- D5 `scripts/upstream-check.mjs` covers C1, C5, and C7 at run time. A fresh `new change` has no delta, and upstream raises CHANGE_NO_DELTAS on it. So it checks that repo with `status --change` only. The `init` templates do not reach `validate`. So it fills the four templates into a change folder with one spec delta and validates that folder. This follows ADR-014.
- D6 `scripts/upstream-keys.json` lists the keys per file, from upstream 2.2.0. `config.yaml` has schema, context, rules, operations, store, githubCopilot, and skillsScope (`project-config.ts`). `.openspec.yaml` has schema, created, goal, affected_areas, initiative, skip_specs, and retire_capabilities (`change-metadata/schema.ts`). `operations.<id>` holds only `guidance`. The JSON records the source file and tag. This follows ADR-014.
- D7 The workflow has three jobs. A `resolve` job runs `npm view` and outputs the number. It stops early with `actions/cache/restore@v4` and `lookup-only: true`. The matrix uses that number, never the word `latest`. The `check` job ends with `actions/cache/save@v4` and `if: success()` on a real file. A `report` job has `needs: check` and `if: failure()`. It alone holds `issues: write`. It creates the label if missing. Each job has `timeout-minutes: 30`. This follows ADR-014.
- D8 The page `docs/upstream.md` holds the contract table and the both CLIs guidance. It says nothing about the community listing. This follows ADR-014.

## Risks / Trade-offs

- A matrix run costs about 130 `npx` calls for each version. Free standard runners absorb it on a public repo. The owner decides if it stays.
- The key list of D6 can lag upstream. The weekly `status` and `validate` runs catch a reject, not an unknown key that upstream ignores.
- A cache entry may expire. Then the next run only repeats the check.
- A fake command proves the wiring, not upstream. Only the weekly run proves the contract.
