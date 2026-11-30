## ADDED Requirements

### Requirement: REQ-CHK-022 One definition site
`check` SHALL report `duplicate-id` for every ID of a built-in or declared kind that two or more current sites define. The line SHALL name the first site. A MODIFIED or REMOVED block of an active change, and every archived copy, SHALL NOT count as a site. A site of a REQ, SCN, or ADR keeps its present rule.

Refs: REQ-CHK-001, REQ-IDX-017, ADR-002, ADR-011

#### Scenario: SCN-CHK-022-1 Two main spec files
- **WHEN** two files under `openspec/specs/` define `REQ-IDX-001`
- **THEN** `check` reports `duplicate-id REQ-IDX-001` and the line names the first file

#### Scenario: SCN-CHK-022-2 Spec and decision file
- **WHEN** a spec file and a decision file both define one ID
- **THEN** `check` reports `duplicate-id` for it

#### Scenario: SCN-CHK-022-3 Two sites of a declared kind
- **WHEN** two `heading` sites of the kind `fr` define `FR-012`, in one file or in two files
- **THEN** `check` reports `duplicate-id FR-012` with the first site

#### Scenario: SCN-CHK-022-4 Modified is not a site
- **WHEN** an active change holds a MODIFIED block for an ID that `openspec/specs/` defines
- **THEN** `check` reports no `duplicate-id` for it

#### Scenario: SCN-CHK-022-5 Archived copy is history
- **WHEN** an archived change holds a copy of an ID that a main spec defines
- **THEN** `check` reports no `duplicate-id` for it

### Requirement: REQ-CHK-023 Duplicate task number
`check` SHALL report `duplicate-task-id` for a task number that a tasks file of an active change defines twice, because `task start`, `context`, and the evidence file key on `<change>/<n>`. An archived tasks file SHALL NOT count. The rule SHALL be a baseline debt kind, so an existing repository can record the debt and fail only on a rise.

Refs: REQ-CHK-001, REQ-ADOPT-005, ADR-011

#### Scenario: SCN-CHK-023-1 Two tasks with one number
- **WHEN** the `tasks.md` of an active change holds two checkboxes numbered `1.1`
- **THEN** `check` reports `duplicate-task-id` for the second one

#### Scenario: SCN-CHK-023-2 Archived and baseline
- **WHEN** an archived `tasks.md` repeats a number, or the baseline holds the key of an active repeat
- **THEN** `check` reports nothing for the archived file, and `gate` passes the baseline repeat

### Requirement: REQ-CHK-024 Declared kind without entry
`check` SHALL print an advisory line `kind-without-entry <name>` for each declared ID kind that has no entry in the index. The line SHALL NOT fail `check` or `gate`, in plain or strict mode. It counts the entries in memory and `build` SHALL NOT print it. It shows a wrong `site`, `level`, or `files` key.

Refs: REQ-IDX-016, REQ-CHK-022, ADR-011

#### Scenario: SCN-CHK-024-1 A wrong site finds nothing
- **WHEN** the config declares the kind `feedback` with `files` that match no scanned file
- **THEN** `check` prints `kind-without-entry feedback` as an advisory line and exits 0

#### Scenario: SCN-CHK-024-2 A kind with entries
- **WHEN** every declared kind has at least one entry
- **THEN** `check` prints no `kind-without-entry` line
