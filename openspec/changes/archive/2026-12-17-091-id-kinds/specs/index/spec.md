## MODIFIED Requirements

### Requirement: REQ-IDX-004 Stale detection and speed
Every command except `build` SHALL compare the `scanned` record with a fresh stat walk of the scan paths. It SHALL also check the index mtime (REQ-IDX-014). A declared kind adds a `kinds` key of the ordered declarations and scanned symlink targets. On a mismatch, a stale index, or none it SHALL rebuild, print `index rebuilt` on stderr, then answer. The walk SHALL not read file contents. `build` SHALL take under 1 s for 2,000 files on Node 22.

Refs: ADR-003, REQ-IDX-014, REQ-IDX-016

#### Scenario: SCN-IDX-004-1 Edited spec
- **WHEN** a spec file changes after `build` and `specctx query x` runs
- **THEN** stderr contains `index rebuilt` and the answer reflects the edit

#### Scenario: SCN-IDX-004-2 Fresh index is silent
- **WHEN** nothing changed since `build`
- **THEN** `specctx query x` prints nothing on stderr

#### Scenario: SCN-IDX-004-3 Speed
- **WHEN** `specctx build` runs on the 2,000 file perf fixture with Node 22
- **THEN** wall time is under 1 s

#### Scenario: SCN-IDX-004-4 Two writes in one clock tick
- **WHEN** a test writes a file, runs `build`, and writes the file again with no pause, 30 times on fresh projects
- **THEN** every `specctx task start` after the second write reads the second text

#### Scenario: SCN-IDX-004-5 Kind config edits
- **WHEN** after `build` only `spec-ctx.toml` changes, to add, edit, swap, or remove a declared kind, the last one included
- **THEN** the next `bundle` prints `index rebuilt`, and its answer matches the new config

#### Scenario: SCN-IDX-004-6 A symlink target moves
- **WHEN** after `build` only the target of a scanned symlink moves into `openspec/`, or out of it, with equal mtimes
- **THEN** the next `bundle` prints `index rebuilt`, and the declared entry goes away or comes back

#### Scenario: SCN-IDX-004-7 Kind key and parity
- **WHEN** two reads run with no change, an index of an older engine has no `kinds` key, and a repo declares no kind
- **THEN** the second read is silent, the older index rebuilds once, and the index with no kind holds no `kinds` key

## ADDED Requirements

### Requirement: REQ-IDX-016 ID kind config
`spec-ctx.toml` SHALL accept `[[ids.kind]]` tables. Each has `name` (lower case, not a built-in kind in any case), `pattern` (a JavaScript regular expression, tested alone against the whole ID), and `site` (`heading` or `title`). `heading` takes `level` (1 to 6, default 3) and `label`. Optional `files` globs limit the defining files. A bad key, name, pattern, or site, or a named group, SHALL give one ConfigError line that names the key and exit 2.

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

#### Scenario: SCN-IDX-016-4 Anchors
- **WHEN** a kind has pattern `^AMD-\d{3}$`, a heading defines `AMD-001`, and a requirement and a design decision have `Refs: AMD-001`
- **THEN** the index holds `AMD-001`, and `related AMD-001` lists both

#### Scenario: SCN-IDX-016-5 A named group
- **WHEN** a config holds only one kind, with pattern `FR-(?<n>\d{3})`
- **THEN** the command gives one ConfigError line on stderr that names `pattern`, and exits 2

### Requirement: REQ-IDX-017 Declared kind definitions in the scan
The scan SHALL index an entry of a declared kind for each defining site. A `heading` site is a header of the set level that starts with the ID, bare or in square brackets, after the optional label. A `title` site is a level 1 header in the first 3 lines. Declared kinds join REQ-IDX-002 and follow a REQ in section, status, change, text, and `Refs:`. A built-in ID shape SHALL NOT be declared. With no kind declared, the index SHALL be as before.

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

#### Scenario: SCN-IDX-017-4 A built-in shape
- **WHEN** a declared pattern matches `001/1.2`, `ADR-001`, `001/D1`, `change/001`, and `cap/x`, and a doc holds a heading for each beside the real one, in either file order
- **THEN** each ID resolves to its built-in entry, and the index holds no declared entry for it

#### Scenario: SCN-IDX-017-5 A removed section
- **WHEN** a changes glob `work/**/*.md` outside `openspec/` holds `### FR-012 Export` under `## REMOVED Requirements`, and `docs/spec/fr.md` defines `FR-012`
- **THEN** the entry has status `removed`, `FR-012` resolves to `docs/spec/fr.md`, and `check` reports no `duplicate-id`

### Requirement: REQ-IDX-018 Declared kind links
A `Refs:` line SHALL accept the ID of a declared kind, in a block of that kind and in any other block. Entries of a declared kind SHALL be canonical by the order of REQ-IDX-003. `query`, `related`, `bundle`, and `context` SHALL resolve them with no code for the kind. `query --kind` SHALL take a declared kind. An unknown ID of a declared kind is an ID for REQ-QRY-035.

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

#### Scenario: SCN-IDX-018-4 An unknown declared ID
- **WHEN** the user runs `context FR-099` and no entry `FR-099` exists
- **THEN** it exits 2, and stderr has `unknown id(s): FR-099` and no `to search by words` line. `context FR-099 FR-100` gives the usage error with no such line

### Requirement: REQ-IDX-021 No declared kind under openspec
A declared kind SHALL NOT define an ID under `openspec/`, because OpenSpec owns the grammar there. The config SHALL refuse a `files` glob that starts with `openspec/` with one ConfigError line and exit 2. The scan SHALL skip a file for a declared kind when its path or its symlink target is under `openspec/`. It SHALL first resolve `./`, `..`, and backslashes, and ignore case on Windows. A `Refs:` line there MAY still name a declared ID.

Refs: REQ-IDX-016, REQ-IDX-017, ADR-014

#### Scenario: SCN-IDX-021-1 A glob under openspec
- **WHEN** the kind `fr` has `files` of `openspec/specs/**`
- **THEN** the command prints one line on stderr that names `files` and `openspec/`, and exits 2

#### Scenario: SCN-IDX-021-2 A broad glob
- **WHEN** the kind `fr` has no `files` key, and `openspec/specs/x/spec.md` and `docs/spec/fr.md` each hold a heading `### FR-012 Export`
- **THEN** the index holds one entry `FR-012`, from `docs/spec/fr.md`

#### Scenario: SCN-IDX-021-3 A reference from a spec
- **WHEN** a requirement under `openspec/specs/` has `Refs: FR-012`, and `docs/spec/fr.md` defines `FR-012`
- **THEN** `related FR-012` lists the requirement, and `check --strict` exits 0 with no `bad-ref` or `dangling-ref`

#### Scenario: SCN-IDX-021-4 A path alias
- **WHEN** `docs/link.md` is a symlink to a spec under `openspec/specs/`, or a scan base is a symlink to that folder
- **THEN** the index holds no declared entry from that spec, and its requirements index as before. On Windows, `OpenSpec/specs/` gets the same skip
