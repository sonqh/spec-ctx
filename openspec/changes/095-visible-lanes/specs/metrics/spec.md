## ADDED Requirements

### Requirement: REQ-STAT-021 Reasons for rework
`stats --change <c>` SHALL print a `rework` part after the table. It holds one line for each different reason of a reopen in the evidence, with its tasks, oldest first. A change with no reopen SHALL print `rework: none`. After a reason, an `earlier` part SHALL hold the 40 newest reasons of other changes in the same form, without those that start with `stale`. Equal times sort by task ID. `--json` SHALL hold both lists. `stats` with no `--change` SHALL stay as it was.

Refs: REQ-STAT-001, ADR-004

#### Scenario: SCN-STAT-021-1 One reason for two tasks
- **WHEN** two tasks opened again for one reason and a third task for another
- **THEN** `rework` holds two lines, and the first names both tasks

#### Scenario: SCN-STAT-021-2 None
- **WHEN** no task of the change opened again
- **THEN** it prints `rework: none` and no `earlier` part, and `--json` holds two empty lists

#### Scenario: SCN-STAT-021-3 Whole project
- **WHEN** `stats` runs with no `--change`
- **THEN** the output has no `rework` part

#### Scenario: SCN-STAT-021-4 Earlier reasons
- **WHEN** the change has one reason and other changes have 45 different ones and two that start with `stale`
- **THEN** `earlier` holds the 40 newest of the 45, each once with its tasks
