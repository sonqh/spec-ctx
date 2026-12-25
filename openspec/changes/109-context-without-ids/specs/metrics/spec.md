## ADDED Requirements

### Requirement: REQ-STAT-021 External recall with no adopt
`scripts/recall-external.sh` SHALL also run `context` on each labelled task in a copy of each clone that has no config and no IDs. It SHALL print how many labelled requirements have a card. It SHALL exit 1 when a repository has less than 95 percent, or when `git status` lists a file after the runs. `--only <name>` SHALL pick one repository.

Refs: ADR-016, REQ-STAT-014, REQ-QRY-042

#### Scenario: SCN-STAT-021-1 Count and clean tree
- **WHEN** the measure runs on an untouched copy of the fixture with a label file
- **THEN** it prints the count of labelled requirements with a card, exits 0, and git lists no change in the copy

#### Scenario: SCN-STAT-021-2 Under the target
- **WHEN** a label names a requirement that `context` does not print for its task
- **THEN** it exits 1 and names the task and the requirement
