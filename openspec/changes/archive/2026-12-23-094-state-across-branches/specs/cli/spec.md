## ADDED Requirements

### Requirement: REQ-CLI-019 Change number taken
`specctx new change <NNN>-<name>` SHALL exit 1 and write nothing when a change folder, active or archived, has the number `NNN`. It SHALL look in this worktree and in the places of REQ-IDS-008. stderr SHALL name the folder, the branch or the worktree that holds it, and the next free number. The same name on another branch counts as taken too. A name with no number, and a change of the same name in this worktree, SHALL follow REQ-CLI-017.

Refs: REQ-CLI-017, REQ-IDS-008, REQ-CHK-004

#### Scenario: SCN-CLI-019-1 Taken here
- **WHEN** `001-a` is archived, `002-b` is active, and `new change 002-c` runs, then `new change 001-d` runs
- **THEN** each exits 1, writes no file, names the folder that has the number, and names `003` as the next free number

#### Scenario: SCN-CLI-019-2 Taken on a branch
- **WHEN** an unmerged branch holds `openspec/changes/003-x/`, and `new change 003-y` runs
- **THEN** it exits 1, writes no file, and stderr names `003-x`, the branch, and `004`

#### Scenario: SCN-CLI-019-3 No number
- **WHEN** `new change add-auth` runs in the same project
- **THEN** it exits 0 and prints the output of REQ-CLI-017
