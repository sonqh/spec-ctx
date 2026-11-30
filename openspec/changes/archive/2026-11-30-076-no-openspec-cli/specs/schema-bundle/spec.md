## MODIFIED Requirements

### Requirement: REQ-SCH-002 Archive compatible
A change written from the bundle templates on the stock `spec-driven` schema SHALL archive with `specctx archive` and the IDs SHALL survive into `openspec/specs/`. After archive `specctx check --strict` SHALL pass on the fixture project.

#### Scenario: SCN-SCH-002-1 Round trip
- **WHEN** `specctx archive` runs on the fixture change
- **THEN** every REQ ID from the change exists once in `openspec/specs/` and `check --strict` prints `0 findings`

### Requirement: REQ-SCH-005 Rules reach the stock schema
The `rules` and `operations` that `init --schema` merges into `openspec/config.yaml` SHALL sit in `openspec/config.yaml` under the keys `rules` and `operations`, and `schema: spec-driven` SHALL stay. `tests/paths/rules-only.sh` SHALL prove it from the merged file with no OpenSpec process.

Refs: ADR-006, REQ-SCH-003

#### Scenario: SCN-SCH-005-1 Rules only
- **WHEN** `specctx init --schema` ran in an empty folder
- **THEN** `openspec/config.yaml` says `schema: spec-driven`, its `rules.specs` list holds `specctx id new`, its `rules.tasks` list holds `Verify:`, and its `operations.apply` list holds `Close each task only with` and `task done`

### Requirement: REQ-SCH-006 Bracketed templates
When `[ids] brackets` is true in `spec-ctx.toml`, `init --schema` SHALL install templates whose requirement and scenario header placeholders sit in square brackets. It SHALL merge `rules.specs` items whose header examples use square brackets. Task citations, `Refs:` lines, code tags, and `Covers:` tags SHALL stay bare. When the value is false or the file is absent, `init --schema` SHALL install the bytes it installs today.

Refs: REQ-SCH-003, REQ-IDX-006, REQ-IDS-004

#### Scenario: SCN-SCH-006-1 Bracketed placeholders
- **WHEN** `spec-ctx.toml` says `brackets = true` and `init --schema` runs
- **THEN** `spec.md` under `openspec/templates/spec-driven-ids/` has the header lines `### Requirement: [REQ-<CAP>-NNN]` and `#### Scenario: [SCN-<CAP>-NNN-1]`, and the task lines of `tasks.md` still cite `[REQ-<CAP>-NNN]` with one pair of brackets

#### Scenario: SCN-SCH-006-2 Bracketed rules
- **WHEN** `spec-ctx.toml` says `brackets = true` and `init --schema` runs on a config without `rules`
- **THEN** the `rules.specs` items show `### Requirement: [REQ-ABC-001] Name` and `#### Scenario: [SCN-ABC-001-1] Name`, and the `rules.tasks` item and the `operations` items are equal to the fragment

#### Scenario: SCN-SCH-006-3 Brackets off
- **WHEN** `spec-ctx.toml` says `brackets = false` or does not exist, and `init --schema` runs
- **THEN** every installed template and every merged item is byte equal to the bundle

#### Scenario: SCN-SCH-006-4 Fresh path with brackets
- **WHEN** an empty folder gets `spec-ctx.toml` with `brackets = true`, then `init --schema`, then one change from the templates with IDs from `id new`
- **THEN** `gate --strict` exits 0 and every requirement and scenario header of the change has its ID in square brackets
