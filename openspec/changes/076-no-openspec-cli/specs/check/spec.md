## ADDED Requirements

### Requirement: REQ-CHK-020 Scenario retitle
A MODIFIED block SHALL keep a main scenario when one of its scenarios has the same whole `SCN-<CAP>-<n>-<m>` ID, even with a new title. `-1` and `-10` differ. A scenario with no ID, or with an ID that two scenarios share, SHALL match by its full title. `check` and `archive` SHALL both follow the rule.

Refs: ADR-011, REQ-CHK-016

#### Scenario: SCN-CHK-020-1 New title, same ID
- **WHEN** a main scenario reads `SCN-AA-001-1 Old title` and a MODIFIED block holds `SCN-AA-001-1 New title`
- **THEN** `check --strict` and `gate` report no dropped scenario, and `archive` writes the new title

#### Scenario: SCN-CHK-020-2 Scenario with no ID
- **WHEN** a main scenario reads `Old case` and a MODIFIED block holds `New case` and no `Old case`
- **THEN** the validator gives the ERROR of REQ-CHK-016 for `Old case`

#### Scenario: SCN-CHK-020-3 Whole ID and duplicate
- **WHEN** the main spec holds `SCN-AA-001-1 A` and `SCN-AA-001-10 B`, and the MODIFIED block holds only `SCN-AA-001-10 C`
- **THEN** the validator gives the ERROR of REQ-CHK-016 for `SCN-AA-001-1 A`. The ID `-10` does not stand for `-1`

### Requirement: REQ-CHK-021 Retired scenario
A MODIFIED block MAY omit a main scenario whose whole ID is the first ID of a row of `decisions/retired-ids.md`, read by `retiredIds()`. The validator SHALL warn `MODIFIED "<req>" drops retired <SCN-ID>` per drop. `check` SHALL report a retired SCN ID in an ADDED or MODIFIED block of an active change only. `check` and `archive` SHALL agree. A row may be added by hand before archive, since `id retire` refuses a live ID.

Refs: ADR-011, REQ-CHK-016, REQ-CHK-020

#### Scenario: SCN-CHK-021-1 Retired scenario omitted
- **WHEN** `decisions/retired-ids.md` has a row for `SCN-AA-001-2` and a MODIFIED block omits that scenario of the main spec
- **THEN** `check --strict` reports no dropped scenario, and `archive` leaves it out of the main spec

#### Scenario: SCN-CHK-021-2 Scenario not retired
- **WHEN** a MODIFIED block omits `SCN-AA-001-3` and no row of `decisions/retired-ids.md` names it
- **THEN** the validator gives the ERROR of REQ-CHK-016 for it

#### Scenario: SCN-CHK-021-3 Warning for a dropped retired scenario
- **WHEN** a MODIFIED block of `REQ-AA-001` omits the retired `SCN-AA-001-2`
- **THEN** the validator prints one WARNING `MODIFIED "REQ-AA-001" drops retired SCN-AA-001-2` and no ERROR

#### Scenario: SCN-CHK-021-4 Retired ID in a block
- **WHEN** an ADDED or MODIFIED block of an active change holds the scenario `SCN-AA-001-2`, or an archived delta holds it, and a row of `decisions/retired-ids.md` names it
- **THEN** `check` reports a reused ID for the active change only, and none for the archived delta or the main spec

#### Scenario: SCN-CHK-021-5 Check and archive agree
- **WHEN** one change omits a retired scenario and another omits one that is not retired
- **THEN** `check` and `archive` both accept the first and both refuse the second
