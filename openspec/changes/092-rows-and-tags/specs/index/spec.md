## MODIFIED Requirements

### Requirement: REQ-IDX-016 ID kind config
`spec-ctx.toml` SHALL accept `[[ids.kind]]` tables with `name` (lower case, not a built-in kind) and `pattern` (a JavaScript regular expression, tested alone against the whole ID). `site` is one of `heading`, `title`, and `row`, or an array of distinct ones. `level` (1 to 6, default 3) and `label` need `heading`. Optional `files` globs limit the sites. A bad key or a named group SHALL give one ConfigError line that names the key, and exit 2.

Refs: REQ-DIST-009, ADR-002, ADR-011

#### Scenario: SCN-IDX-016-1 A valid kind
- **WHEN** the config declares name `fr`, pattern `FR-\d{3}`, and site `heading`
- **THEN** the config loads and holds one declared kind `fr` with level 3

#### Scenario: SCN-IDX-016-2 A bad declaration
- **WHEN** a declared kind has name `Req`, a bad regular expression, site `cell`, a repeated site, `label` with site `row`, or no pattern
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

#### Scenario: SCN-IDX-016-6 A built-in name
- **WHEN** a declared kind has name `adr`
- **THEN** the ConfigError line names `name` and suggests another name, and the exit code is 2

## ADDED Requirements

### Requirement: REQ-IDX-022 Row sites
The scan SHALL index a `row` site: a line that starts with `|`, with the ID at the start of its first cell. The ID MAY be bare, in brackets, a link, or bold. A separator row or a row in a code fence SHALL NOT be a site. The title is the rest of the first cell, or else the second cell. The text is the row. A live heading or title site of an ID SHALL win over each row site of that ID.

Refs: REQ-IDX-016, REQ-IDX-017, REQ-CHK-022

#### Scenario: SCN-IDX-022-1 A row
- **WHEN** the kind `fr` has site `row`, and `docs/req.md` holds the row `| FR-012 | Export a report | Must |`
- **THEN** the index holds `FR-012` of kind `fr` with the title `Export a report`, and `bundle FR-012` prints the row

#### Scenario: SCN-IDX-022-2 Bold, brackets, and other cells
- **WHEN** rows start with `| **FR-013** |`, `| [FR-014] |`, and `| [FR-019](req.md) |`, a line `FR-020 | x |` has no leading pipe, and a row holds `FR-015` only in its second cell
- **THEN** the index holds `FR-013`, `FR-014`, and `FR-019`, and no entry `FR-015` or `FR-020`

#### Scenario: SCN-IDX-022-3 Not a site
- **WHEN** a separator row `|---|---|` and a row `| FR-016 | x |` inside a code fence appear
- **THEN** the index holds no entry from either

#### Scenario: SCN-IDX-022-4 A heading wins
- **WHEN** the kind `bug` has sites `heading` and `row`, `bugs.md` has the heading `### BUG-0042 Loses rows`, and an index table in `status.md` has the row `| BUG-0042 | open |`
- **THEN** `BUG-0042` resolves to the heading, the index holds no row entry for it, and `check` reports no `duplicate-id`

#### Scenario: SCN-IDX-022-7 A removed heading
- **WHEN** the only heading of `BUG-0043` sits under `## REMOVED Requirements` in a changes glob outside `openspec/`, and a row in `status.md` defines it
- **THEN** `BUG-0043` resolves to the row

#### Scenario: SCN-IDX-022-5 Two rows
- **WHEN** two files each define `FR-017` with a row, and no heading defines it
- **THEN** `check` reports one `duplicate-id` that names the first site

#### Scenario: SCN-IDX-022-6 Under openspec
- **WHEN** the kind `fr` has site `row` and no `files`, and `openspec/specs/x/spec.md` holds the row `| FR-018 | x |`
- **THEN** the index holds no entry `FR-018`

### Requirement: REQ-IDX-023 Declared tags in code and tests
In a code or test file that is not markdown, a comment marker (`//`, `#`, `/*`, `*`) and then a declared ID SHALL be a tag line. Every ID after the marker SHALL link. A code file SHALL give a code entry, and a test file a test entry. A REQ tag line SHALL also link its declared IDs. A declared ID on a `Covers:` line SHALL give a test entry. With no kind declared, REQ-IDX-008 SHALL hold as it is.

Refs: REQ-IDX-007, REQ-IDX-008, REQ-IDX-018

#### Scenario: SCN-IDX-023-1 A code tag
- **WHEN** `src/export.ts` has the line `// FR-012 (BUG-0042): the CSV writer` and both IDs are declared
- **THEN** `related FR-012` and `related BUG-0042` each list `src/export.ts` as code

#### Scenario: SCN-IDX-023-2 A test tag
- **WHEN** `tests/export.test.ts` starts with `// BUG-0042: the writer kept the header twice`
- **THEN** `related BUG-0042` lists the file as a test, and `context BUG-0042` prints it

#### Scenario: SCN-IDX-023-3 Not a tag
- **WHEN** a code line is `// see FR-012`, `const id = "FR-012"`, or `// FR-0123`, or `src/notes.md` under the code glob has the bullet `* FR-012 note`
- **THEN** the index holds no code entry for `FR-012`

#### Scenario: SCN-IDX-023-4 Covers
- **WHEN** a test line is `// Covers: FR-012, REQ-AB-001`
- **THEN** the index holds a test entry for `FR-012` and one for `REQ-AB-001`

#### Scenario: SCN-IDX-023-6 A REQ first
- **WHEN** `FR-012` is declared and a code line is `// REQ-AB-001 FR-012 note`
- **THEN** the index holds a code entry for `REQ-AB-001` and one for `FR-012`

#### Scenario: SCN-IDX-023-5 No kind declared
- **WHEN** the config has no kind and a code line is `// FR-012 note`
- **THEN** the index is the same as before, and the parity goldens hold

### Requirement: REQ-IDX-024 Labelled refs line
A declared kind MAY set `refs`, a list of non-empty labels. Inside an entry of that kind, a line that starts with a label SHALL count as a `Refs:` line. A list marker and bold markup MAY come first. Its built-in and declared IDs SHALL be refs of the entry. Other lines of the entry SHALL give no refs. A bad `refs` value SHALL give one ConfigError line that names `refs`, and exit 2.

Refs: REQ-IDX-016, REQ-IDX-018, ADR-016

#### Scenario: SCN-IDX-024-1 A labelled line
- **WHEN** the kind `bug` has `refs = ["Spec refs:"]`, and the heading `### BUG-0042 Loses rows` holds the line `- **Spec refs:** FR-012, ADR-001`
- **THEN** `related FR-012` lists `BUG-0042`, and `context BUG-0042` prints `FR-012`

#### Scenario: SCN-IDX-024-2 Prose is no link
- **WHEN** the same entry says `FR-013 broke too` on another line
- **THEN** `BUG-0042` has no ref to `FR-013`

#### Scenario: SCN-IDX-024-3 A bad value
- **WHEN** a kind has `refs = "Spec refs:"` or `refs = [""]`
- **THEN** the command prints one line on stderr that names `refs`, and exits 2
