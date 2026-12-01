## ADDED Requirements

### Requirement: REQ-QRY-031 Current text on a card
`context` and `bundle` SHALL print the card of an entry whose current entry differs with the label `| current: <ID>` after the trust columns. The body of the card is the text of the current entry. That body prints once, in the first card that holds it. A later card of the same current entry prints its head only. The `--json` block adds `current`. Output with no edge stays as before.

Refs: REQ-IDX-020, REQ-QRY-004

#### Scenario: SCN-QRY-031-1 Amended requirement
- **WHEN** `context FR-001` runs and AMD-002 is the latest amendment
- **THEN** the card of FR-001 ends with `| current: AMD-002` and holds the text of AMD-002 only

#### Scenario: SCN-QRY-031-2 Body prints once
- **WHEN** the bundle holds FR-001 and AMD-002
- **THEN** the text of AMD-002 prints in one card and the other card prints its head

#### Scenario: SCN-QRY-031-3 JSON field
- **WHEN** `context FR-001 --json` runs
- **THEN** the block of FR-001 sets `current` to AMD-002

### Requirement: REQ-QRY-032 Stale entries leave the walk
`related` and `bundle` SHALL replace a superseded entry or an older amendment found by the walk with its current ID. `query` SHALL omit them unless `--all`, and SHALL end the line of an amended entry with `current: <ID>`. A requested ID prints even when it is stale.

Refs: REQ-IDX-020, REQ-QRY-031

#### Scenario: SCN-QRY-032-1 Walk replaces a stale entry
- **WHEN** a bug refs AMD-001 and AMD-002 is the latest
- **THEN** `related` of the bug lists AMD-002 and not AMD-001

#### Scenario: SCN-QRY-032-2 Query omits stale
- **WHEN** `query` matches the text of a superseded FR
- **THEN** the FR is not listed, and `--all` lists it

#### Scenario: SCN-QRY-032-3 Requested stale ID
- **WHEN** `bundle FR-004` runs and FR-005 supersedes it
- **THEN** the card of FR-004 prints with `current: FR-005` and the text of FR-005
