## ADDED Requirements

### Requirement: REQ-IDX-016 ID family config
`spec-ctx.toml` SHALL accept `[[ids.family]]` tables. Each has `kind` (lower case, not a built-in kind), `pattern` (a JavaScript regular expression for the whole ID), and `site` (`heading` or `title`). `heading` takes `level` (1 to 6, default 3) and `label`. Optional `files` globs limit the defining files. Optional `format` and `width` allow `id new`. A bad key, kind, pattern, or site SHALL give one ConfigError line that names the key and exit 2.

Refs: REQ-DIST-009, ADR-002, ADR-011

#### Scenario: SCN-IDX-016-1 A valid family
- **WHEN** the config declares kind `fr`, pattern `FR-\d{3}`, and site `heading`
- **THEN** the config loads and holds one family of kind `fr` with level 3

#### Scenario: SCN-IDX-016-2 A bad declaration
- **WHEN** a family has kind `req`, a pattern that is not a regular expression, a site `row`, or no pattern
- **THEN** each case gives one line on stderr that names the key, and the exit code is 2

#### Scenario: SCN-IDX-016-3 No family declared
- **WHEN** the config declares no family
- **THEN** the config holds an empty family list and the index is the same as before

### Requirement: REQ-IDX-017 Family definitions in the scan
The scan SHALL index one entry for each defining site of a declared family, with the kind of the family. A `heading` site is a header of the set level that starts with the ID, bare or in square brackets, after the optional label. A `title` site is a level 1 header in the first 3 lines. Status, change, text, and `Refs:` follow the rules of a REQ. With no family declared, the index SHALL be as before.

Refs: REQ-IDX-001, REQ-IDX-002, REQ-IDX-003, ADR-011

#### Scenario: SCN-IDX-017-1 A heading site
- **WHEN** a file holds `### FR-012 Export a report` and a `Refs:` line below it, and the family `fr` has level 3
- **THEN** the index holds an entry `FR-012` of kind `fr` with the title, the text, and the refs

#### Scenario: SCN-IDX-017-2 A title site
- **WHEN** the file `bugs/BUG-0042.md` starts with `# BUG-0042 Report loses rows` and the family `bug` has site `title`
- **THEN** the index holds an entry `BUG-0042` of kind `bug`

#### Scenario: SCN-IDX-017-3 Files limit the sites
- **WHEN** the family `fr` has `files` of `docs/spec/**` and a file outside it holds `### FR-099 Note`
- **THEN** the index holds no entry `FR-099`

### Requirement: REQ-IDX-018 Family links
A `Refs:` line SHALL accept the ID of a declared family, in a family block and in any other block. Entries of a family SHALL be canonical by the order of REQ-IDX-003. `query`, `related`, `bundle`, and `context` SHALL resolve them with no family code. `query --kind` SHALL take the kind of the family.

Refs: REQ-IDX-003, REQ-QRY-001, ADR-007

#### Scenario: SCN-IDX-018-1 Refs in both directions
- **WHEN** a bug block has `Refs: FR-012` and a requirement block has `Refs: BUG-0042`
- **THEN** `related FR-012` lists `BUG-0042` and `related BUG-0042` lists `FR-012`, and `check` reports no `bad-ref`

#### Scenario: SCN-IDX-018-2 Query by kind
- **WHEN** the index holds entries of kind `fr` and `bug`
- **THEN** `query report --kind fr` lists only the entries of kind `fr`

#### Scenario: SCN-IDX-018-3 Context for a family ID
- **WHEN** the user runs `context FR-012`
- **THEN** the bundle holds the card of `FR-012` and the cards of the entries that link to it
