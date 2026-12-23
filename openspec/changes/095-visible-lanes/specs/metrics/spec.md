## ADDED Requirements

### Requirement: REQ-STAT-021 Reasons for rework
`stats --change <c>` SHALL print a `rework` part after the table. It holds one line for each different reason of a reopen in the evidence, with its tasks, oldest first. A change with no reopen SHALL print `rework: none`. `--json` SHALL hold the same list under `rework`. `stats` with no `--change` SHALL stay as it was.

Refs: REQ-STAT-001, ADR-004

#### Scenario: SCN-STAT-021-1 One reason for two tasks
- **WHEN** two tasks opened again for one reason and a third task for another
- **THEN** `rework` holds two lines, and the first names both tasks

#### Scenario: SCN-STAT-021-2 None
- **WHEN** no task of the change opened again
- **THEN** it prints `rework: none`, and `--json` holds an empty list

#### Scenario: SCN-STAT-021-3 Whole project
- **WHEN** `stats` runs with no `--change`
- **THEN** the output has no `rework` part
