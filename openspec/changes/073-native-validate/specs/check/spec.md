## ADDED Requirements

### Requirement: REQ-CHK-014 Validate goldens
The validate rules SHALL match the pinned OpenSpec 2.2.0. For each fixture repo under `tests/fixtures/validate/`, the native validator SHALL give the same `valid` flag and the same ERROR and WARNING list, by level, path, and message, as the recorded output of `validate --all --strict --json`. Tests SHALL read only the saved goldens and SHALL NOT start OpenSpec.

Refs: REQ-CHK-001, REQ-CLI-005

### Requirement: REQ-CHK-015 Main spec rules
The validator SHALL check each main spec like OpenSpec 2.2.0. It SHALL need `## Purpose` and `## Requirements` and at least one requirement. It SHALL warn on a Purpose under 50 characters or a placeholder, on a requirement body over 500 characters, with no SHALL or MUST, or with no scenario. It SHALL fail a requirement with no body text.

Refs: REQ-CHK-014, REQ-CHK-011

### Requirement: REQ-CHK-016 Delta rules
The validator SHALL check each delta spec of an active change like OpenSpec 2.2.0. It SHALL report a duplicate name in one section, a name in two sections, an unpaired RENAMED FROM or TO, an ADDED or MODIFIED block with no scenario, and a MODIFIED block that drops a scenario of its main spec. Warnings are SHALL or MUST, length, and scenario steps.

Refs: REQ-CHK-014, REQ-CHK-012

### Requirement: REQ-CHK-017 Change rules
The validator SHALL fail a change with no delta, unless `.openspec.yaml` sets `skip_specs: true` and `specs/` holds no file. For a change named by id, it SHALL fail a `## Why` under 50 or over 1000 characters and an empty `## What Changes`. It SHALL warn on duplicate task numbers and on a task file with no checkbox.

Refs: REQ-CHK-014, REQ-CHK-016
