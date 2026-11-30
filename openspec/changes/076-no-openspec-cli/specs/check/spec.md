## ADDED Requirements

### Requirement: REQ-CHK-020 Scenario retitle
A MODIFIED block SHALL keep a main scenario when one of its scenarios starts with the same `SCN-` ID, even with a new title. A scenario with no ID SHALL match by its full title. `check` and `archive` SHALL both follow the rule. A MODIFIED block that has no scenario with that ID SHALL still fail as REQ-CHK-016 says.

Refs: ADR-011, REQ-CHK-016

#### Scenario: SCN-CHK-020-1 New title, same ID
- **WHEN** a main scenario reads `SCN-AA-001-1 Old title` and a MODIFIED block holds `SCN-AA-001-1 New title`
- **THEN** `check --strict` and `gate` report no dropped scenario, and `archive` writes the new title

#### Scenario: SCN-CHK-020-2 Scenario with no ID
- **WHEN** a main scenario reads `Old case` and a MODIFIED block holds `New case` and no `Old case`
- **THEN** the validator gives the ERROR of REQ-CHK-016 for `Old case`

#### Scenario: SCN-CHK-020-3 Missing ID
- **WHEN** a main scenario reads `SCN-AA-001-2 Gone` and the MODIFIED block holds no scenario that starts with `SCN-AA-001-2`
- **THEN** the validator gives the ERROR of REQ-CHK-016 for it
