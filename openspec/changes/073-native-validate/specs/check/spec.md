## ADDED Requirements

### Requirement: REQ-CHK-014 Validate goldens
The validate rules SHALL match the pinned OpenSpec 2.2.0. For each fixture repo under `tests/fixtures/validate/`, the native validator SHALL give the `valid` flag and the ERROR and WARNING list of the recorded `validate --all --strict --json`. The list compares path, then level, then message, in that order. Tests SHALL read only the saved goldens and SHALL NOT start OpenSpec.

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
The validator SHALL fail a change with no delta, unless `.openspec.yaml` sets `skip_specs: true` and `specs/` holds no file. For the active change only, it SHALL fail a `## Why` under 50 or over 1000 characters and an empty `## What Changes`. It SHALL warn on duplicate task numbers and on a task file with no checkbox.

Refs: REQ-CHK-014, REQ-CHK-016

#### Scenario: SCN-CHK-017-1 No delta and skip_specs
- **WHEN** a change has no delta file, and then it sets `skip_specs: true` with an empty `specs/`
- **THEN** the first fails with `Change must have at least one delta`, and the second is valid

#### Scenario: SCN-CHK-017-2 Proposal sections
- **WHEN** the active change has a 20 character Why, or an empty What Changes, and an inactive change has the same fault
- **THEN** the active change fails with the message of each, and the inactive change gives no proposal issue

#### Scenario: SCN-CHK-017-3 Task files
- **WHEN** a `tasks.md` under `## 1.` has two tasks `1.1`, or has bullets and no checkbox
- **THEN** the validator gives a WARNING for each

### Requirement: REQ-CHK-018 invalid-spec rule
`check --strict` SHALL report `invalid-spec` for each ERROR or WARNING of the validator, at its file and line, with the message as detail. Plain `check` SHALL run no validator rule. `baseline write` SHALL record `invalid-spec`. A fault that REQ-CHK-011 or REQ-CHK-012 owns SHALL print once, under that rule. Issues sort by path, level, then message.

Refs: REQ-CHK-014, REQ-CHK-015, REQ-CHK-016, REQ-CHK-017, REQ-CHK-002

#### Scenario: SCN-CHK-018-1 Strict only
- **WHEN** a main spec has a requirement with no scenario, and `check` and `check --strict` run
- **THEN** plain `check` prints no `invalid-spec` finding, and `check --strict` prints one at the header line and exits 1

#### Scenario: SCN-CHK-018-2 One fault, one rule
- **WHEN** a delta requirement is over 500 characters, and a main spec has a placeholder Purpose
- **THEN** `check --strict` prints `spec-length` and `placeholder-purpose` for them and no `invalid-spec` for the same faults

#### Scenario: SCN-CHK-018-3 Baseline
- **WHEN** `baseline write` runs on a tree with an `invalid-spec` finding, and a second fault is added
- **THEN** `check --strict` reports only the second, and prints `baselined: 1`

#### Scenario: SCN-CHK-018-4 Order
- **WHEN** one spec has a WARNING and an ERROR, and another path sorts before it
- **THEN** the findings list the earlier path first, then ERROR before WARNING, then by message

## MODIFIED Requirements

### Requirement: REQ-CHK-011 Purpose rules
`check --strict` SHALL report `delta-without-purpose <cap>` for a delta of an active change when the capability has no main spec and the delta has no `## Purpose` text. `check` SHALL warn `placeholder-purpose <cap>` for a main spec Purpose that is empty or reads as `TBD`, `TODO`, or the archive placeholder. `check --strict` SHALL report it as hard. Archived deltas are exempt.

Refs: REQ-CHK-001, REQ-CHK-006

#### Scenario: SCN-CHK-011-1 New capability without Purpose
- **WHEN** an active change has a delta for `newcap`, no main spec for `newcap` exists, and the delta has no `## Purpose`
- **THEN** `check --strict` exits 1 and prints `delta-without-purpose  newcap`, and plain `check` prints no such finding

#### Scenario: SCN-CHK-011-2 Purpose present or capability known
- **WHEN** the delta has a `## Purpose` with one sentence, or the capability already has a main spec
- **THEN** `check --strict` prints no `delta-without-purpose` finding

#### Scenario: SCN-CHK-011-3 Placeholder in a main spec
- **WHEN** `openspec/specs/newcap/spec.md` has a `## Purpose` whose text is `TBD - created by archiving change demo. Update Purpose after archive.`
- **THEN** `check` prints `warning: placeholder-purpose newcap` and exits 0, and `check --strict` prints `placeholder-purpose  newcap` as a finding and exits 1

#### Scenario: SCN-CHK-011-4 Archived delta
- **WHEN** a delta without `## Purpose` sits under `openspec/changes/archive/`
- **THEN** `check --strict` prints no `delta-without-purpose` finding
