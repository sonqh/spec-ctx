# check delta

## ADDED Requirements

### Requirement: REQ-CHK-029 A change with only its proposal
`check --strict` and `gate` SHALL accept a `spec-driven` change that has `proposal.md`, no `tasks.md`, and no markdown file under `specs/`. `next` stops there for the owner (REQ-LOOP-042), so the missing delta SHALL be no finding. With a spec file or a task file, it SHALL be an `invalid-spec` finding again. `archive` SHALL still refuse such a change. The step `upstream` SHALL keep the verdict of OpenSpec.

Refs: REQ-CHK-017, REQ-CHK-018, REQ-LOOP-042, ADR-016

#### Scenario: SCN-CHK-029-1 The proposal stop
- **WHEN** `next` returns `plan_stop` for a change that has only `proposal.md`, or `proposal.md` and `design.md`, and `check --strict`, `gate`, and `gate --strict` run
- **THEN** each exits 0 and prints no `invalid-spec`

#### Scenario: SCN-CHK-029-2 A later file with no delta
- **WHEN** the same change also has a `tasks.md`, or a file under `specs/` with no delta section
- **THEN** `check --strict` and `gate` exit 1 and print `Change must have at least one delta`

#### Scenario: SCN-CHK-029-3 No proposal
- **WHEN** the change folder has no `proposal.md`, or the schema of the change is not `spec-driven`
- **THEN** `check --strict` and `gate` exit 1 with the same message

#### Scenario: SCN-CHK-029-4 Archive and upstream
- **WHEN** `archive` runs on a change that has only `proposal.md`, and `gate` runs with an `upstream` command that refuses this change
- **THEN** `archive` exits 1, names the missing delta, and moves nothing. `gate` prints `upstream: fail` and no difference from the native verdict

#### Scenario: SCN-CHK-029-5 Another fault
- **WHEN** a change that has only `proposal.md` also has an unknown key in `.openspec.yaml`
- **THEN** `check --strict` exits 1, names the key, and does not name the missing delta

## MODIFIED Requirements

### Requirement: REQ-CHK-018 invalid-spec rule
`check --strict` SHALL report `invalid-spec` for each ERROR or WARNING of the validator, at its file and line, with its message. REQ-CHK-029 has the one exception. Plain `check` SHALL run no validator rule. `baseline write` SHALL record `invalid-spec`. A WARNING that REQ-CHK-011 or REQ-CHK-012 owns SHALL print once, under that rule. An empty Purpose stays an ERROR here. A baselined finding keys on the file and the detail. Issues sort by path, level, then message.

Refs: REQ-CHK-014, REQ-CHK-002

#### Scenario: SCN-CHK-018-1 Strict only
- **WHEN** a main spec has a requirement with no scenario, and `check` and `check --strict` run
- **THEN** plain `check` prints no `invalid-spec` finding, and `check --strict` prints one at its file and exits 1

#### Scenario: SCN-CHK-018-2 One fault, one rule
- **WHEN** a delta requirement is over 500 characters, and a main spec has a placeholder Purpose
- **THEN** `check --strict` prints `spec-length` and `placeholder-purpose` for them and no `invalid-spec` for the same faults

#### Scenario: SCN-CHK-018-3 Baseline
- **WHEN** `baseline write` runs on a tree with an `invalid-spec` finding, and a second fault is added
- **THEN** `check --strict` reports only the second, and prints `baselined: 1`

#### Scenario: SCN-CHK-018-4 Order
- **WHEN** one spec has a WARNING and an ERROR, and another path sorts before it
- **THEN** the findings list the earlier path first, then ERROR before WARNING, then by message
