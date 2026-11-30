## Why

spec-ctx 0.7 still starts the OpenSpec CLI in two places when it plans a change. `next` runs `openspec status --change <c> --json`, and the plan stop prints `openspec new change <name>`. A repo with no network or a new OpenSpec release cannot plan. Changes 073 and 074 made validate and archive native. This change makes the planning state native. It is the third change of version 0.7 (ADR-011).

## What Changes

- Goldens first. A script records the output of the pinned OpenSpec 2.2.0. `new change` gives the folder and `.openspec.yaml`. `status --change <c> --json` gives the state at each planning stage. Tests read only the saved files.
- A new command `specctx new change <name>` creates the same folder, the same `.openspec.yaml`, and the same refusals as `openspec new change` (REQ-CLI-017). It has no `--json`.
- A native reader of the planning state replaces `openspecStatus`. It reads which artifacts of the `spec-driven` schema exist and gives the same `isPlanningComplete` and the same next artifact (REQ-LOOP-023, REQ-LOOP-024, REQ-LOOP-001). A change that names another schema stops with `planning_unsupported`.
- REQ-DIST-016 changes (MODIFIED). It drops the status probe of `next`, which no longer exists.
- `next` and `status` print `<run> new change <name>` at the no-change plan stop (REQ-CLI-007, REQ-LOOP-022).
- `specctx-run` gets its own planning steps. It no longer follows the upstream `openspec-propose` skill (REQ-SKL-008, REQ-SKL-005).

## Layer and benefit

- Neither layer: ADR-007 item 4 support, ADR-011 Delivery 075. The skill steps are layer 2. They make the skills depend on one fewer tool and read existing requirements with `context`. No retrieval feature changes.
- Benefit: a stranger plans a change from nothing to the plan stop with no OpenSpec process and no network.
- Measure: from an `openspec/` folder with no change to the plan stop, 0 OpenSpec processes start. A test sets `SPECCTX_OPENSPEC` to a stub that writes a marker file, runs `new change`, `next`, `check --strict`, and `gate --strict`, and finds no marker. Before, at least 3 processes started.

## Out of scope

- Removal of `[gate] openspec`, `SPECCTX_OPENSPEC`, the version probe of `init`, and the `openspec/` root check (076). The README and `CLAUDE.md` wording (076).
- Schemas other than `spec-driven`, the `--schema`, `--description`, `--goal`, and `--store` flags, and the `instructions` command of OpenSpec.
- Record model work of 0.8. No new runtime dependency and no LLM call.
