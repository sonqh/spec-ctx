# Design

## Context

- The reference is `@fission-ai/openspec@2.2.0`. Its rules live in `core/validation/validator.js`, `constants.js`, `task-numbering.js`, `task-checkboxes.js`, `purpose-placeholder.js`, and `core/parsers/requirement-blocks.js`.
- `validate --all --strict --json` reads each active change with `validateChangeDeltaSpecs` and each main spec with `validateSpec`. It does not read `proposal.md`. A direct `validate <change>` adds the `## Why` and `## What Changes` rules.
- The verdict is `errors == 0 and warnings == 0` in strict mode. INFO issues never change it.
- `src/check/length.ts` already holds the fence mask and the 500 character count that OpenSpec uses.
- `tests/fixtures/` is in `[scan] ignore`, so fixture IDs stay out of the index.
- The gate step runs `${openspec} validate --all` through `spawnSync` (`src/cli/gate.ts`).

## Decisions

- D1 Goldens first. A script `scripts/record-validate-goldens.mjs` runs `npx -y @fission-ai/openspec@2.2.0 validate --all --strict --json` in each fixture repo and writes `expected.json` beside it. It strips `durationMs` and `root`. For a change with a proposal case it also runs `validate <id> --strict --json` into `item-<id>.json`. Only the script reaches the network, and a human runs it. Tests read the saved files. The fixtures hold one repo per rule, a failing and a passing one, so a golden names the rule it pins. Refs: ADR-011, REQ-CHK-014
- D2 What a test compares. Per item: `id`, `type`, `valid`, and the ERROR and WARNING issues as `level`, `path`, and `message`. It ignores `line`, INFO issues, and the order of items. The native messages copy the OpenSpec text for each ported rule, so the rule hit is the message. Refs: REQ-CHK-014
- D3 The port covers the rules that can change the verdict on our grammar:
  - Main spec rules:
    - the Purpose and Requirements sections
    - a Purpose under 50 characters, and the placeholder Purpose
    - a body over 500 characters, with no SHALL or MUST, or empty
    - a requirement with no scenario, and a scenario with no WHEN or THEN step
  - Delta rules:
    - the four section headers
    - a duplicate in one section, and a name in two sections
    - the RENAMED pairing
    - a missing scenario, a missing SHALL or MUST, the length, and scenario steps
    - an orphan requirement outside a delta section
    - a delta file outside `specs/<cap>/spec.md`
    - scenario loss against the main spec
  - Change rules:
    - no delta, `skip_specs`, and unknown `.openspec.yaml` keys
    - duplicate task numbers, and a task file with no checkbox
  - Proposal rules, for a named change only: `## Why` of 50 to 1000 characters and a `## What Changes` with text.
  
  Not ported: INFO notes, the merge dry run that reports `Archive would refuse`, the nested change layout, schemas other than `spec-driven`, and the Chinese keyword forms. The fixtures decide the edge. A rule that a fixture shows and the code lacks is a bug of this change. Refs: REQ-CHK-015, REQ-CHK-016, REQ-CHK-017
- D4 Module layout. `src/validate/blocks.ts` holds the shared reader: fence mask, requirement blocks, scenario blocks, name folding. `spec.ts`, `delta.ts`, and `change.ts` hold the rules. `run.ts` lists the items and builds the report. `check/length.ts` exports its fence mask, so there is one definition. Node 22 APIs only. No new dependency. Refs: ADR-001, REQ-CHK-015
- D5 Command shape. `specctx validate [<id>] [--strict] [--json]`. With no id it validates every main spec and every active change, like `--all`. With an id it validates that one item, and for a change it adds the proposal rules. An id that matches no item exits 2. `--json` prints OpenSpec's shape (`items`, `summary`, `version` "1.0") with no `durationMs`. Without `--strict` only ERRORs fail. Text output: `ok <type>/<id>` or `fail <type>/<id>`, one indented line per issue, then a `Totals` line. Help text passes `lint ste --baseline 0` with no disable. Refs: REQ-CLI-012
- D6 `check` stays as it is. ADR-011 says the validate rules move into `check`. Tests build many small repos with hand-written deltas and run `check --strict` on them. The parity repo holds a planted invalid delta (`007-parity-plant`), so a wrapped rule would change `check-strict.out` of the parity golden and hit most of those tests. `baseline write` has five debt kinds, and an adopted OpenSpec repo has no way to baseline a sixth. This change makes the validator callable by `check` through `src/validate/run.ts` and does not wire it. The lead decides whether a later change wires it, with a baseline kind. `gate --strict` runs `check` and `validate` in order, so the gate sees both. Refs: ADR-011, REQ-CHK-001
- D7 The gate step. `gate.ts` calls the validator in process and prints `validate: ok` or `validate: ok (strict)`. On failure it prints `validate: fail` and the issue lines, then stops. It no longer reads `GateOpts.openspec`. The field and `[gate] openspec` stay for `next` and the archive guidance. Change 076 removes them. The gate log still names the step `validate`. Refs: REQ-CLI-004

## Risks / Trade-offs

- A rule that OpenSpec 2.2.0 has and the fixtures miss gives a native pass and an OpenSpec fail. The goldens bound this. A new OpenSpec release can add rules. The pin stays until the owner moves it.
- Many existing gate tests run on hand-made repos with `SPECCTX_OPENSPEC=/bin/true`. Native validate can fail them. Task 3.2 fixes the fixtures of those tests.
- `help-golden` and the gate step text change. Their goldens are re-recorded with a note in the verification record.
