## Why

spec-ctx 0.7 still starts the OpenSpec CLI in two places when it plans a change. `next` runs `openspec status --change <c> --json`, and the plan stop prints `openspec new change <name>`. A repo with no network or a new OpenSpec release cannot plan. Changes 073 and 074 made validate and archive native. This change makes the planning state native. It is the third change of version 0.7 (ADR-011).

## What Changes

- Goldens first. A script records the output of the pinned OpenSpec 2.2.0. `new change` gives the folder and `.openspec.yaml`. `status --change <c> --json` gives the state at each planning stage. Tests read only the saved files.
- A new command `specctx new change <name>` creates the same folder, the same `.openspec.yaml`, and the same refusals as `openspec new change` (REQ-CLI-017).
- A native reader of the planning state replaces `openspecStatus`. It reads which artifacts of the `spec-driven` schema exist and gives the same `isPlanningComplete` and the same next artifact (REQ-LOOP-023, REQ-LOOP-001).
- `next` and `status` print `<run> new change <name>` at the no-change plan stop (REQ-CLI-007, REQ-LOOP-022).
- `specctx-run` gets its own planning steps. It no longer follows the upstream `openspec-propose` skill (REQ-SKL-008, REQ-SKL-005).

## Layer and benefit

- Layer 1 for the state reader and the command: link integrity (ADR-007 item 4), ADR-011 0.7 item 3. The skill steps are layer 2. They make the skills depend on one fewer tool. No retrieval feature changes.
- Benefit: a stranger plans a change from nothing to the plan stop with no OpenSpec process and no network.
- Measure: planning a change from nothing to the plan stop starts 0 OpenSpec processes. Before, it started at least 3 (`new change`, and one `status` per `next`).

## Out of scope

- Removal of `[gate] openspec`, `SPECCTX_OPENSPEC`, the version probe of `init`, and the `openspec/` root check (076). The README and `CLAUDE.md` wording (076).
- Schemas other than `spec-driven`, the `--schema`, `--description`, `--goal`, and `--store` flags, and the `instructions` command of OpenSpec.
- Record model work of 0.8. No new runtime dependency and no LLM call.
