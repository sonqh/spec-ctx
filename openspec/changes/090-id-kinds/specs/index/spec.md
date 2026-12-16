## ADDED Requirements

### Requirement: REQ-IDX-016 ID kind config
`spec-ctx.toml` SHALL accept `[[ids.kind]]` tables. Each has `name` (lower case, not a built-in kind in any case), `pattern` (a JavaScript regular expression for the whole ID), and `site` (`heading` or `title`). `heading` takes `level` (1 to 6, default 3) and `label`. Optional `files` globs limit the defining files. A bad key, name, pattern, or site SHALL give one ConfigError line that names the key and exit 2.

Refs: REQ-DIST-009, ADR-002, ADR-011

#### Scenario: SCN-IDX-016-1 A valid kind
- **WHEN** the config declares name `fr`, pattern `FR-\d{3}`, and site `heading`
- **THEN** the config loads and holds one declared kind `fr` with level 3

#### Scenario: SCN-IDX-016-2 A bad declaration
- **WHEN** a declared kind has name `Req`, a pattern that is not a regular expression, a site `row`, or no pattern
- **THEN** each case gives one line on stderr that names the key, and the exit code is 2

#### Scenario: SCN-IDX-016-3 No kind declared
- **WHEN** the config declares no kind
- **THEN** the config holds an empty kind list and the index is the same as before

### Requirement: REQ-IDX-017 Declared kind definitions in the scan
The scan SHALL index one entry for each defining site of a declared kind, with that kind. A `heading` site is a header of the set level that starts with the ID, bare or in square brackets, after the optional label. A `title` site is a level 1 header in the first 3 lines. Status, change, text, and `Refs:` follow the rules of a REQ. With no kind declared, the index SHALL be as before.

Refs: REQ-IDX-001, REQ-IDX-002, REQ-IDX-003, ADR-011

#### Scenario: SCN-IDX-017-1 A heading site
- **WHEN** a file holds `### FR-012 Export a report` and a `Refs:` line below it, and the kind `fr` has level 3
- **THEN** the index holds an entry `FR-012` of kind `fr` with the title, the text, and the refs

#### Scenario: SCN-IDX-017-2 A title site
- **WHEN** the file `bugs/BUG-0042.md` starts with `# BUG-0042 Report loses rows` and the kind `bug` has site `title`
- **THEN** the index holds an entry `BUG-0042` of kind `bug`

#### Scenario: SCN-IDX-017-3 Files limit the sites
- **WHEN** the kind `fr` has `files` of `docs/spec/**` and a file outside it holds `### FR-099 Note`
- **THEN** the index holds no entry `FR-099`

### Requirement: REQ-IDX-018 Declared kind links
A `Refs:` line SHALL accept the ID of a declared kind, in a block of that kind and in any other block. Entries of a declared kind SHALL be canonical by the order of REQ-IDX-003. `query`, `related`, `bundle`, and `context` SHALL resolve them with no code for the kind. `query --kind` SHALL take a declared kind.

Refs: REQ-IDX-003, REQ-QRY-001, ADR-007

#### Scenario: SCN-IDX-018-1 Refs in both directions
- **WHEN** a bug block has `Refs: FR-012` and a requirement block has `Refs: BUG-0042`
- **THEN** `related FR-012` lists `BUG-0042` and `related BUG-0042` lists `FR-012`, and `check` reports no `bad-ref`

#### Scenario: SCN-IDX-018-2 Query by kind
- **WHEN** the index holds entries of kind `fr` and `bug`
- **THEN** `query report --kind fr` lists only the entries of kind `fr`

#### Scenario: SCN-IDX-018-3 Context for a declared kind ID
- **WHEN** the user runs `context FR-012`
- **THEN** the bundle holds the card of `FR-012` and the cards of the entries that link to it

### Requirement: REQ-IDX-021 No declared kind under openspec
A declared kind SHALL NOT define an ID under `openspec/`, because OpenSpec owns the grammar there. The config SHALL refuse a `files` glob that starts with `openspec/` with one ConfigError line and exit 2. The scan SHALL skip every file under `openspec/` for a declared kind. A `Refs:` line there MAY still name a declared ID.

Refs: REQ-IDX-016, REQ-IDX-017, ADR-014

#### Scenario: SCN-IDX-021-1 A glob under openspec
- **WHEN** the kind `fr` has `files` of `openspec/specs/**`
- **THEN** the command prints one line on stderr that names `files` and `openspec/`, and exits 2

#### Scenario: SCN-IDX-021-2 A broad glob
- **WHEN** the kind `fr` has no `files` key, and `openspec/specs/x/spec.md` and `docs/spec/fr.md` each hold a heading `### FR-012 Export`
- **THEN** the index holds one entry `FR-012`, from `docs/spec/fr.md`

#### Scenario: SCN-IDX-021-3 A reference from a spec
- **WHEN** a requirement under `openspec/specs/` has `Refs: FR-012`, and `docs/spec/fr.md` defines `FR-012`
- **THEN** `related FR-012` lists the requirement, and `check --strict` reports no `bad-ref`
