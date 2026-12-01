## MODIFIED Requirements

### Requirement: REQ-GOV-002 IDs never reused
A removed ID SHALL be added to `decisions/retired-ids.md` with date and reason. `check` SHALL report `reused-id` when a retired ID appears as a canonical entry. It SHALL report it for a scenario ID in an ADDED or MODIFIED block of an active change. The main spec and archived changes keep their copies.

#### Scenario: SCN-GOV-002-1 Retired ID reappears
- **WHEN** `retired-ids.md` lists `REQ-QRY-009` and a spec defines it
- **THEN** `check` exits 1 with `reused-id REQ-QRY-009`

#### Scenario: SCN-GOV-002-2 Retired scenario ID in an active change
- **WHEN** `retired-ids.md` lists `SCN-AA-001-2` and an ADDED or MODIFIED block of an active change holds it
- **THEN** `check` reports `reused-id` for it, and none for the main spec or an archived delta
