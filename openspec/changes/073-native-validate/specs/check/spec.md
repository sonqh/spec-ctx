## ADDED Requirements

### Requirement: REQ-CHK-014 Validate goldens
The validate rules SHALL match the pinned OpenSpec 2.2.0. For each fixture repo under `tests/fixtures/validate/`, the native validator SHALL give the `valid` flag and the ERROR and WARNING list of the recorded `validate --all --strict --json`. The list compares level, path, and message. Tests SHALL read only the saved goldens and SHALL NOT start OpenSpec.

Refs: REQ-CHK-001, REQ-CLI-005

#### Scenario: SCN-CHK-014-1 Every fixture matches its golden
- **WHEN** the validator runs on each fixture repo with `--strict`
- **THEN** each item has the `valid` flag and the ERROR and WARNING list of its golden

#### Scenario: SCN-CHK-014-2 Goldens cover each rule
- **WHEN** a test reads the goldens of all fixtures
- **THEN** each rule of REQ-CHK-015, REQ-CHK-016, and REQ-CHK-017 has one failing fixture and one passing fixture

#### Scenario: SCN-CHK-014-3 No network
- **WHEN** the golden tests run with no network and no OpenSpec CLI on PATH
- **THEN** they pass and start no process of OpenSpec

### Requirement: REQ-CHK-015 Main spec rules
The validator SHALL check each main spec like OpenSpec 2.2.0. It SHALL need `## Purpose`, `## Requirements`, and one requirement. It SHALL warn on a Purpose under 50 characters or a placeholder. It SHALL warn on a requirement body over 500 characters, with no SHALL or MUST, or with no scenario. It SHALL fail a requirement with no body text.

Refs: REQ-CHK-014, REQ-CHK-011

#### Scenario: SCN-CHK-015-1 Purpose and sections
- **WHEN** a main spec has no `## Purpose`, a 10 character Purpose, or a Purpose that starts with `TBD`
- **THEN** the first fails, and the other two give a WARNING that fails `--strict`

#### Scenario: SCN-CHK-015-2 Requirement body and scenario
- **WHEN** a requirement has no SHALL or MUST, no scenario, or a body of 501 characters
- **THEN** the validator gives a WARNING for each, and an ERROR when the body is empty

#### Scenario: SCN-CHK-015-3 A clean spec
- **WHEN** a main spec has a Purpose of 50 characters, and a requirement with SHALL and one scenario with WHEN and THEN
- **THEN** the item is valid with no issue

### Requirement: REQ-CHK-016 Delta rules
The validator SHALL check each delta spec of an active change like OpenSpec 2.2.0. It SHALL report a duplicate name in one section, a name in two sections, and an unpaired RENAMED FROM or TO. It SHALL report an ADDED or MODIFIED block with no scenario. It SHALL report a MODIFIED block that drops a scenario of its main spec. It SHALL warn on SHALL or MUST, length, and scenario steps.

Refs: REQ-CHK-014, REQ-CHK-012

#### Scenario: SCN-CHK-016-1 Duplicates and conflicts
- **WHEN** a delta lists one name twice in ADDED, or one name in MODIFIED and REMOVED
- **THEN** the validator gives an ERROR that names the section pair and the requirement

#### Scenario: SCN-CHK-016-2 RENAMED pairs
- **WHEN** a RENAMED section has a FROM line with no TO line
- **THEN** the validator gives an ERROR that names the missing side and the line

#### Scenario: SCN-CHK-016-3 Scenario loss in MODIFIED
- **WHEN** a MODIFIED block omits a scenario that its main spec has
- **THEN** the validator gives an ERROR that lists the omitted scenario

#### Scenario: SCN-CHK-016-4 A valid delta
- **WHEN** a delta has one ADDED, one MODIFIED, one REMOVED, and one RENAMED entry with no fault
- **THEN** the item is valid

### Requirement: REQ-CHK-017 Change rules
The validator SHALL fail a change with no delta, unless `.openspec.yaml` sets `skip_specs: true` and `specs/` holds no file. For a change named by id, it SHALL fail a `## Why` under 50 or over 1000 characters and an empty `## What Changes`. It SHALL warn on duplicate task numbers and on a task file with no checkbox.

Refs: REQ-CHK-014, REQ-CHK-016

#### Scenario: SCN-CHK-017-1 No delta and skip_specs
- **WHEN** a change has no delta file, and then it sets `skip_specs: true` with an empty `specs/`
- **THEN** the first fails with `Change must have at least one delta`, and the second is valid

#### Scenario: SCN-CHK-017-2 Proposal sections
- **WHEN** `validate <change> --strict` runs on a change with a 20 character Why, or an empty What Changes
- **THEN** each fails with its message, and the run with no id does not read the proposal

#### Scenario: SCN-CHK-017-3 Task files
- **WHEN** a `tasks.md` under `## 1.` has two tasks `1.1`, or has bullets and no checkbox
- **THEN** the validator gives a WARNING for each
