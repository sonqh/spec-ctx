# Design

## Context

- The reference is `@fission-ai/openspec@2.2.0`. Its rules live in `core/validation/validator.js`, `constants.js`, `task-numbering.js`, `task-checkboxes.js`, `purpose-placeholder.js`, and `core/parsers/requirement-blocks.js`.
- `validate --all --strict --json` reads each active change with `validateChangeDeltaSpecs` and each main spec with `validateSpec`. It does not read `proposal.md`. The proposal rules belong to a direct `validate <change>` and move to 074.
- The verdict is `errors == 0 and warnings == 0` in strict mode. INFO issues never change it.
- `check()` in `src/check/check.ts` joins the strict-only rules in one list (`spec-length`, `delta-without-purpose`, and others). Every caller (`runCheck`, `stats`, `next`, `adopt`) goes through it.
- `tests/fixtures/` is in `[scan] ignore`, so fixture IDs stay out of the index.
- The gate step runs `${openspec} validate --all` through `spawnSync` (`src/cli/gate.ts`).

## Decisions

- D1 Goldens first. `scripts/record-validate-goldens.mjs` runs `npx -y @fission-ai/openspec@2.2.0 validate --all --strict --json` in each fixture repo and writes `expected.json` beside it. It strips `durationMs` and `root`. For a change with a proposal case it also runs `validate <id> --strict --json` into `item-<id>.json`. `--record` is the only way to rewrite an expected file. Only the script reaches the network, and a human runs it. Tests read the saved files. The fixtures hold one failing and one passing repo per rule. Refs: ADR-011, REQ-CHK-014
- D2 What a test compares. Per item: `id`, `type`, `valid`, and the ERROR and WARNING issues as `path`, `level`, and `message`. Both sides sort the issues by path, then level (ERROR first), then message. The compare ignores `line`, INFO issues, and the order of items. The native messages copy the OpenSpec text, so the rule hit is the message. The check wrapper uses the same sort order. Refs: REQ-CHK-014, REQ-CHK-018
- D3 The port covers the rules that can change the verdict on our grammar:
  - Main spec rules:
    - the Purpose and Requirements sections
    - a Purpose under 50 characters, and the placeholder Purpose
    - a body over 500 characters, with no SHALL or MUST, or empty
    - a requirement with no scenario, and a scenario with no WHEN or THEN step
  - Delta rules:
    - the four section headers
    - prose before the first requirement of a section, or in a non-delta `## X` section (a WARNING that fails strict)
    - a duplicate in one section, and a name in two sections
    - the RENAMED pairing
    - a missing scenario, a missing SHALL or MUST, the length, and scenario steps
    - an orphan requirement outside a delta section
    - a delta file outside `specs/<cap>/spec.md`
    - scenario loss against the main spec
  - Change rules:
    - no delta, `skip_specs`, and unknown `.openspec.yaml` keys
    - duplicate task numbers, and a task file with no checkbox

  Not ported: INFO notes, the merge dry run that reports `Archive would refuse`, the nested change layout, schemas other than `spec-driven`, and the Chinese keyword forms. A rule that a fixture shows and the code lacks is a bug of this change. Refs: REQ-CHK-015, REQ-CHK-016, REQ-CHK-017
- D4 Reuse. No second parser. `src/validate/` imports these:
  - `fenceMask` and `requirementText` from `src/check/length.ts`. `fenceMask` is already the OpenSpec fence rule. Task 2.1 exports it.
  - `purposeOf` from `src/check/purpose.ts`. The placeholder test moves there as one exported function with the OpenSpec rule (a shouted `TBD` or `TODO`, a punctuated lowercase one, and the archive sentence). `placeholderPurposeWarnings` calls it, so REQ-CHK-011 and the validator share one definition.
  - The RENAMED reader. `renamedTargets` in `check.ts` reads only TO lines. The validator needs FROM and TO pairs and the unpaired lines. The pair reader lives in `src/validate/delta.ts`, and task 3.1 makes `renamedTargets` call it. One reader remains.
  - `fenceToggle` and `blockRange` in `src/index/scan.ts` stay private to the index. They serve a different job, the range of a block for the index. Merging them with `fenceMask` would touch the index and the parity goldens, so the validator does not use them.

  Node 22 APIs only. No new dependency. Refs: ADR-001, REQ-CHK-015, REQ-CHK-016
- D5 `check --strict` is the validator. `check()` adds `validateFindings(root)` to its strict-only list. Each ERROR or WARNING becomes a finding: `file` and `line` of the issue, rule `invalid-spec`, id `<type>/<item>`, and the message as detail. Plain `check` runs no validator rule, so plain `check` and the loop stay fast. `RULES` in `hints.ts` gets the hint. `BASELINE_RULES` and `DEBT_RULES` gain `invalid-spec`. The baseline key is `invalid-spec <file> <detail>`, like `missing-id` in `src/baseline/baseline.ts`. A second fault in a baselined item still shows. A baselined finding no longer fails `check` or the `validate` step of `gate`. Refs: REQ-CHK-018, REQ-CHK-002
- D6 Ownership of overlapping faults. One fault prints once. The wrapper drops only WARNING-level overlaps:
  - REQ-CHK-011 owns the placeholder Purpose of a main spec, which is a WARNING in OpenSpec. The wrapper drops that issue. REQ-CHK-011 changes: plain `check` warns, and `check --strict` reports `placeholder-purpose` as hard. Before, `gate --strict` failed on it through OpenSpec, so the verdict stays.
  - An empty Purpose is an ERROR in OpenSpec. It stays under `invalid-spec`, so the plain gate step still fails on it. REQ-CHK-011 no longer names the empty Purpose.
  - REQ-CHK-012 owns the 500 character length of ADDED and MODIFIED requirements in active deltas, a WARNING. The wrapper drops both. The length of a main spec requirement stays with `invalid-spec`.
  - `delta-without-purpose` has no OpenSpec rule. It stays as it is.

  Tests assert the drops. Refs: REQ-CHK-011, REQ-CHK-012, REQ-CHK-018
- D7 The gate step. The step keeps its name `validate`, so the gate log `steps` list and the gate output lines stay the same for readers of them. It no longer reads `GateOpts.openspec` and starts no process. In `--strict`, the `check` step already ran the validator and failed on any finding, so `validate: ok (strict)` prints from that result and runs no second pass. Without `--strict`, the step runs the validator once for ERRORs with the baseline applied. It prints `validate: ok` or `validate: fail` with the issue lines. The log line and its JSON keys do not change. `[gate] openspec` and `SPECCTX_OPENSPEC` stay parsed for `next` and the archive guidance. Change 076 removes them. Refs: REQ-CLI-004
- D8 Parity. The parity repo holds the planted invalid change `007-parity-plant`. `check-strict.out` changes. `tests/parity/run.sh --record` rewrites it, and `docs/verification/073.md` notes the diff. `tests/check/strict.test.ts` (SCN-CHK-002-2) reads that golden and passes after the record. The other six goldens must stay. Refs: REQ-CHK-018

## Risks / Trade-offs

- A rule that OpenSpec 2.2.0 has and the fixtures miss gives a native pass and an OpenSpec fail. The goldens bound this. The pin stays until the owner moves it.
- Many tests run `check --strict` on small repos with hand-written deltas. Native rules can fail them. Task 3.1 runs the full `bun test` and fixes the fixture repos.
- An adopted repo with old validate debt gets `invalid-spec` findings in `--strict`. `baseline write` holds that debt.
- `help-golden` changes for `check` and `gate`. The goldens are re-recorded with a note in the verification record.
