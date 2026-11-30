## Why

spec-ctx 0.6.0 starts the OpenSpec CLI to archive a change. This is one of the four starts that ADR-011 removes. A repo with no network, or with a new OpenSpec release, cannot close a change. Change 073 made the validate step native. This change makes the archive step native. It is the second change of version 0.7.

## What Changes

- Goldens first. A script records the result of the pinned OpenSpec 2.2.0 `archive -y` on fixture repos under `tests/fixtures/archive/`. A second script replays archived changes of this repo from git history and saves the inputs and results under `tests/fixtures/archive-replay/`. Tests read only the saved files (REQ-CLI-016).
- A new command `specctx archive <change> [-y]` merges each delta spec into `openspec/specs/<cap>/spec.md` in the order RENAMED, REMOVED, MODIFIED, ADDED. It moves the change to `openspec/changes/archive/YYYY-MM-DD-<name>/` and keeps `.openspec.yaml`. The layout is the one of OpenSpec (REQ-CLI-013, REQ-CLI-014).
- The command refuses on the pre-checks of OpenSpec and writes nothing when any check fails (REQ-CLI-015).
- The proposal rules (`## Why` of 50 to 1000 characters, `## What Changes` not empty) print as warnings and do not refuse (REQ-CHK-019).
- `next` and `status` print the native command. The archive guidance and `specctx-run` follow (REQ-LOOP-022).

## Layer and benefit

- Neither layer. Link integrity (ADR-007 item 4), ADR-011 0.7 item 1. It adds no retrieval feature.
- Benefit: a stranger archives a change with no OpenSpec CLI and no network, and the IDs survive into `openspec/specs/` as before.
- Measure for 0.7, with no OpenSpec CLI on the machine: the replay of at least 20 archived changes gives the same `openspec/specs/` bytes as git history. A difference stays only when OpenSpec 2.2.0 gives it too.

## Out of scope

- Native `new change` and planning state (075). Removal of `[gate] openspec`, the version probe, and the root check (076).
- Capability retirement (`retire_capabilities`), `--no-validate`, `--skip-specs`, `--json`, a prompt, the claim file, and the link and rename guards of OpenSpec.
- Any record model work of 0.8. No new runtime dependency and no LLM call.
