## Why

spec-ctx 0.6.0 starts the OpenSpec CLI at run time. The validate step of `gate` is one of four starts. A repo with no network, or with a new OpenSpec release, cannot pass the gate. `context` never needed the CLI, but `gate` and `check` do. ADR-011 decided that spec-ctx owns the life cycle of a spec. Its Delivery section says the validate rules move into `check`. This change is the first of version 0.7.

## What Changes

- Goldens first. A script records the JSON output of the pinned OpenSpec 2.2.0 on fixture repos under `tests/fixtures/validate/`. Tests read only the saved files (REQ-CHK-014).
- A native validator in `src/validate/` gives the verdict of `openspec validate --all --strict` for the grammar of this project (REQ-CHK-015, REQ-CHK-016, REQ-CHK-017).
- `check --strict` reports the validator findings as the rule `invalid-spec`. `baseline write` records them (REQ-CHK-018).
- The `validate` step of `gate` no longer starts `[gate] openspec` (REQ-CLI-004). The placeholder Purpose becomes hard in `--strict` (REQ-CHK-011).
- No new command. `check --strict` is the validator, so the 1.0 surface stays small.

## Layer and benefit

- Neither layer. Link integrity (ADR-007 item 4), ADR-011 0.7 item 1. It serves the stranger goal of ADR-008 and adds no retrieval feature.
- Benefit: `check` and `gate` run with no OpenSpec CLI and no network. A stranger on a bare machine gets the same verdict as the pinned OpenSpec.
- Measure for 0.7: the parity goldens pass with no OpenSpec CLI on the machine. For this change, the validator matches every golden and `check --strict` stays at 0 findings on this repo.

## Out of scope

- Native archive (074), native `new change` and planning state (075), and removal of `[gate] openspec`, the version probe, and the root check (076).
- A standalone `validate` command.
- The proposal rules (`## Why` of 50 to 1000 characters, `## What Changes` not empty). They move to 074, the archive check. `validate --all` does not apply them either.
- Any record model work of 0.8. No new runtime dependency and no LLM call.
