## REMOVED Requirements

### Requirement: REQ-CHK-020 Scenario retitle
**Reason**: ADR-014 decision 2. Upstream OpenSpec 2.2.0 matches a MODIFIED scenario by its full title. A delta that passed `check --strict` on a retitle failed `openspec validate`.
**Migration**: A MODIFIED block keeps each scenario title. To retitle a scenario, remove it in the block and add it with a new ID. The old ID goes to `decisions/retired-ids.md`.

### Requirement: REQ-CHK-021 Retired scenario
**Reason**: ADR-014 decision 2. Upstream raises an ERROR for any scenario that a MODIFIED block omits, retired or not. The rule that `check` reports a retired scenario ID in an active change moves to REQ-GOV-002.
**Migration**: Never omit a scenario in a MODIFIED block. To drop a scenario, move its requirement to REMOVED and add a new one.

## MODIFIED Requirements

### Requirement: REQ-CHK-016 Delta rules
The validator SHALL check each delta spec of an active change like OpenSpec 2.2.0. It SHALL report a duplicate name in one section, a name in two sections, and an unpaired RENAMED FROM or TO. It SHALL report an ADDED or MODIFIED block with no scenario. It SHALL report a MODIFIED block that drops a scenario of its main spec. It SHALL warn on prose that no requirement carries. It SHALL warn on SHALL or MUST, length, and scenario steps.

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

#### Scenario: SCN-CHK-016-5 Prose outside a requirement
- **WHEN** a delta section has prose before its first requirement, or a `## Notes` section holds text
- **THEN** the validator gives a WARNING that names the line, and `--strict` fails

#### Scenario: SCN-CHK-016-6 Scenario matches by its full title
- **WHEN** a MODIFIED block gives a scenario a new title, or omits a scenario that `decisions/retired-ids.md` names
- **THEN** the validator gives the ERROR of this requirement for the old title, and `archive` refuses the block with the same names
