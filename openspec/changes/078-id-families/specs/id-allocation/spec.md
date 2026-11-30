## ADDED Requirements

### Requirement: REQ-IDS-007 Allocation for a family
`specctx id new <kind>` SHALL print the next ID of a declared family that has a `format`. The `format` holds `{n}` once. Next SHALL be one more than the highest number in the index entries of that kind, padded to `width`. A family with no `format` SHALL exit 2 with a line that names the key `format`. An unknown kind SHALL exit 2 and list the declared kinds.

Refs: REQ-IDS-001, REQ-IDX-016, ADR-011

#### Scenario: SCN-IDS-007-1 Next family ID
- **WHEN** the family `bug` has format `BUG-{n}` and width 4, and the highest entry is `BUG-0042`
- **THEN** `id new bug` prints `BUG-0043`

#### Scenario: SCN-IDS-007-2 No format
- **WHEN** the family `fr` has no `format` and the user runs `id new fr`
- **THEN** the exit code is 2 and the line names the key `format`

#### Scenario: SCN-IDS-007-3 Unknown kind
- **WHEN** the user runs `id new zzz` and the config declares `fr` and `bug`
- **THEN** the exit code is 2 and the line lists `fr` and `bug`
