## ADDED Requirements

### Requirement: REQ-CLI-021 Gate JSON
`specctx gate --json` SHALL print one JSON object with the keys `ok`, `strict`, `failed_step`, and `steps`, and no other text on stdout. `failed_step` is the name of the step that failed, or null. Each item of `steps` has `name`, `state`, and `lines`. `state` is `ok`, `skipped`, or `fail`. `lines` holds the text that the step prints without `--json`. A step that did not run has no item. The exit code and the gate log do not change.

Refs: REQ-CLI-002, REQ-CLI-004

#### Scenario: SCN-CLI-021-1 A clean project
- **WHEN** `gate --json` runs on a project with no `.git` and no fault
- **THEN** stdout is one JSON object with `ok` true and `failed_step` null, the step `baseline` has the state `skipped`, and the command exits 0

#### Scenario: SCN-CLI-021-2 A failed step
- **WHEN** a spec has a dangling ref and `gate --json` runs
- **THEN** `ok` is false, `failed_step` is `check`, the only step is `check` with the state `fail`, its `lines` name the finding, and the command exits 1
