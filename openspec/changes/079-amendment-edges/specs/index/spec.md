## ADDED Requirements

### Requirement: REQ-IDX-019 Amendment edge lines
The scan SHALL read the lines `Amends: <ID>` and `Supersedes: <ID>` under an entry, in the same block loop as `Refs:`. A line holds one ID or a comma list. The entry stores `amends` and `supersedes`. Each target also joins its `refs`, once, even when a `Refs:` line names it. A text that is no ID gives `bad-ref`. An index with no such line has neither field.

#### Scenario: SCN-IDX-019-1 Scan reads edge lines
- **WHEN** an entry holds `Amends: FR-001` and `Supersedes: FR-002, FR-003`
- **THEN** the entry stores `amends` and `supersedes`, and `refs` holds each target

#### Scenario: SCN-IDX-019-2 Bad target text
- **WHEN** an `Amends:` line holds `see above`
- **THEN** the scan reports `bad-ref` for the line

#### Scenario: SCN-IDX-019-3 No edge line
- **WHEN** a repository has no such line
- **THEN** no entry has `amends` or `supersedes`, and the index matches the one of 078

Refs: REQ-IDX-017, ADR-002

### Requirement: REQ-IDX-020 Current entry of an ID
The index SHALL give one current entry for each ID. Its latest amendment is the highest-ordered live entry among all entries that amend it at any depth. The order key is the number, the last digit run of the ID, then the ID text. A superseded ID takes the current entry of its latest successor. An older amendment takes the latest amendment of its target. The edge of an archived, modified, or removed entry counts for nothing.

Refs: REQ-IDX-019

#### Scenario: SCN-IDX-020-1 Amended twice
- **WHEN** AMD-001 and AMD-002 both amend FR-001
- **THEN** the current entry of FR-001 is AMD-002, and of AMD-001 is AMD-002

#### Scenario: SCN-IDX-020-2 Chain
- **WHEN** AMD-002 amends AMD-001, and AMD-001 amends FR-001
- **THEN** the current entry of FR-001 is AMD-002

#### Scenario: SCN-IDX-020-3 Superseded
- **WHEN** FR-005 supersedes FR-004 and AMD-003 amends FR-005
- **THEN** the current entry of FR-004 is AMD-003

#### Scenario: SCN-IDX-020-4 Archived edge
- **WHEN** only an archived entry holds the amend line
- **THEN** the current entry of the target is the target

#### Scenario: SCN-IDX-020-5 Mixed depth
- **WHEN** AMD-003 and AMD-002 amend FR-001 and AMD-005 amends AMD-002
- **THEN** the current entry of FR-001 is AMD-005
