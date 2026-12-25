## ADDED Requirements

### Requirement: REQ-IDX-026 Front matter
The scan SHALL skip the YAML front matter of a markdown file. Front matter opens with `---` on line 1, has text on line 2, and closes at the next `---` line. With no close, the file has none. The first 3 lines of a title site and of an ADR header SHALL count from the end of the front matter. An entry keeps its line number in the file.

Refs: REQ-IDX-001, REQ-IDX-017

#### Scenario: SCN-IDX-026-1 A title below front matter
- **WHEN** a record has 8 lines of front matter and then `# BUG-0042 Report loses rows`
- **THEN** the index holds `BUG-0042` with the line 9, and an ADR file with front matter gives its ADR entry

#### Scenario: SCN-IDX-026-2 No front matter
- **WHEN** a file opens with `---` and has no close, or line 2 is blank
- **THEN** the scan reads each line, as before

#### Scenario: SCN-IDX-026-3 A header in the front matter
- **WHEN** a YAML comment `# BUG-0043 note` is in the front matter
- **THEN** the index holds no entry `BUG-0043` for it

### Requirement: REQ-IDX-027 Code links of a declared kind
A declared kind SHALL accept the key `code`, true or false, with the default false. With true, a code or test file SHALL link to each ID of the kind that a line of the file names. The ID can be in a comment, a string, or the code. The index SHALL hold one entry for each file and ID, at the first line that names the ID. A test file gives a `test` entry, and any other file gives a `code` entry. An ID is a whole run of letters, digits, `_`, and `-`.

Refs: REQ-IDX-008, REQ-IDX-016, REQ-IDX-018

#### Scenario: SCN-IDX-027-1 A citation inside a comment
- **WHEN** the kind `fr` has `code = true`, and a code file and a test file each name `FR-001` in the middle of a comment
- **THEN** `context FR-001` prints one code line and one test line

#### Scenario: SCN-IDX-027-2 One entry for each file
- **WHEN** a file names `FR-001` on 3 lines and `FR-002` on one of them
- **THEN** the index holds one entry for each ID, at its first line

#### Scenario: SCN-IDX-027-3 A longer token
- **WHEN** a code line holds `FR-0011` or `X_FR-001`
- **THEN** the index holds no entry for `FR-001` from that line

#### Scenario: SCN-IDX-027-4 The key is off
- **WHEN** a kind has no `code` key, or `code = false`
- **THEN** the index is the same as before. A value that is not true or false gives one ConfigError line that names `code`, and exit 2

### Requirement: REQ-IDX-028 Refs none
A `Refs:` line of a block whose whole value is `none` SHALL name no ID and give no finding. `none` beside an ID stays a `bad-ref`.

Refs: REQ-IDX-018, REQ-CHK-001

#### Scenario: SCN-IDX-028-1 No reference
- **WHEN** one block has `Refs: none` and another has `Refs: ADR-001, none`
- **THEN** `check` reports `bad-ref` for the second block only
