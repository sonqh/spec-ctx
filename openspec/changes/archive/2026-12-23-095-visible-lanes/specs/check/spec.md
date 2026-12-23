## ADDED Requirements

### Requirement: REQ-CHK-027 Order of the lanes
`check` SHALL give a hard finding `bad-after` for an `After:` item that names no group of a change in this worktree. A cycle and a line in another form than REQ-LOOP-029 SHALL give it too. An item that names a change this worktree does not have SHALL give the advisory finding `unseen-after`, because another branch can hold that change. Each finding names the file, the line, and the item.

Refs: REQ-LOOP-029

#### Scenario: SCN-CHK-027-1 Unknown group
- **WHEN** a plan with two groups holds `After: 7`
- **THEN** `check` exits 1 with one `bad-after` finding that names `7`

#### Scenario: SCN-CHK-027-2 Cycle
- **WHEN** lane 002/1 waits for 003/1, and lane 003/1 waits for 002/1
- **THEN** `check` exits 1 and the finding names both lanes

#### Scenario: SCN-CHK-027-3 No line
- **WHEN** no plan holds an `After:` line
- **THEN** `check` prints what it printed before this change

#### Scenario: SCN-CHK-027-4 A change on another branch
- **WHEN** a plan holds `After: 001/2`, and this worktree has no change 001
- **THEN** `check` exits 0 with one `unseen-after` finding, and the lane is `waiting`

### Requirement: REQ-CHK-028 Overlap before the build
`check --strict` SHALL give an advisory finding for two overlaps in the active changes. `lane-overlap`: two lanes of one change with no order between them name a common path. `shared-req`: two changes with no order between them modify or remove one requirement. Each finding SHALL name both sides and what they share.

Refs: ADR-016, REQ-LOOP-030

#### Scenario: SCN-CHK-028-1 One file in two free lanes
- **WHEN** lanes 2 and 3 hold `After: 1` and both name `src/a.ts`
- **THEN** `check --strict` prints one `lane-overlap` finding with both lanes and the path, and exits 0

#### Scenario: SCN-CHK-028-2 One requirement in two changes
- **WHEN** changes 002 and 003 both modify `REQ-SEA-001`
- **THEN** `check --strict` prints one `shared-req` finding with both changes, and an `After: 002` in 003 removes it

#### Scenario: SCN-CHK-028-3 A closed lane
- **WHEN** each task of one of the two lanes is closed
- **THEN** the pair gives no finding
