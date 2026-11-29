## Why

spec-ctx 0.6.0 starts the OpenSpec CLI at run time. The validate step of `gate` is one of four starts. A repo with no network, no Node cache of the package, or a changed OpenSpec release cannot pass the gate. ADR-011 decided that spec-ctx owns the life cycle of a spec and needs no OpenSpec CLI at run time. This change is the first of version 0.7. It takes the validate step, because its output is a verdict that goldens can pin before code exists.

## What Changes

- A native validator in `src/validate/` gives the verdict of `openspec validate --all --strict` of the pinned 2.2.0 for the grammar of this project (REQ-CHK-015, REQ-CHK-016, REQ-CHK-017).
- Goldens come first. The saved JSON output of OpenSpec 2.2.0 on fixture repos under `tests/fixtures/validate/` is the test oracle. Tests never start OpenSpec (REQ-CHK-014).
- New command `specctx validate [<id>] [--strict] [--json]` (REQ-CLI-012).
- The `validate` step of `gate` calls the native validator. `[gate] openspec` stays parsed and still serves `next` and archive until change 076 (REQ-CLI-004).

## Layer and benefit

- Layer 2 support for layer 1. The engine stops needing the OpenSpec CLI at run time, which is the order of work of ADR-011. A stranger who runs `context` and `gate` needs no OpenSpec install and no network, so the 5 minute goal of ADR-008 holds on a bare machine.
- The checks keep the links true. The measure for 0.7 is that the parity goldens pass with no OpenSpec CLI on the machine. For this change, the validator matches every golden and gives valid on this repo.

## Out of scope

- Native archive (074), native `new change` and planning state (075), and removal of `[gate] openspec`, the version probe, and the root check (076).
- A `check` rule that wraps the validator. See design D6.
- Any record model work of 0.8. No new runtime dependency and no LLM call.
