## ADDED Requirements

### Requirement: REQ-IDX-029 Names for requirements with no ID
`build` SHALL give a name to each requirement header with no ID in a `specs/<cap>/spec.md` file outside the archive. The name is `<cap>#<title>`. The title part is in lower case, with `-` between the words. Over 40 characters, it ends at a word, then `~` and four hex digits of its hash. Titles that differ only in signs get the digits too. The index SHALL hold these requirements in a list `names`. No command SHALL write a name into a project file.

Refs: ADR-002, REQ-IDX-003

#### Scenario: SCN-IDX-029-1 Name and record
- **WHEN** `openspec/specs/user-auth/spec.md` holds `### Requirement: Session timeout` with no ID
- **THEN** `names` holds `user-auth#session-timeout` with the kind `req`, `named: true`, its file, line, title, and text, and `entries` holds no such record
- **AND** a capability folder called `archive` under `openspec/specs/` holds current specs, and its headers get names

#### Scenario: SCN-IDX-029-2 Nested folder and long titles
- **WHEN** `openspec/specs/core/auth/spec.md` holds two titles that share their first 50 characters
- **THEN** both names start with `core/auth#` and end with `~` and four hex digits, and the two names differ
- **AND** the titles `Support C` and `Support C++` of one capability get two names that end the same way
- **AND** the index holds a `cap/core/auth` entry

#### Scenario: SCN-IDX-029-3 Pending version
- **WHEN** an active change holds the header of a main requirement under `## MODIFIED Requirements`, and neither has an ID
- **THEN** both copies have one name, and the copy of the change is canonical with `status: modified`

#### Scenario: SCN-IDX-029-4 No name
- **WHEN** a header holds an ID, sits in the archive, or sits in a file that is no `specs/<cap>/spec.md` file
- **THEN** it gets no name, and an index with no name at all has no `names` key

### Requirement: REQ-IDX-030 Index of another version
`build` SHALL write the version of spec-ctx into the index as `engine`. A load SHALL rebuild an index that has no `engine` or the one of another version, as on a mismatch of REQ-IDX-004.

Refs: REQ-IDX-004

#### Scenario: SCN-IDX-030-1 Upgrade
- **WHEN** another version wrote the index, no file changed since, and `query` runs
- **THEN** stderr has `index rebuilt`, the answer comes from the new index, and a second `query` prints nothing on stderr

### Requirement: REQ-IDX-031 Index place before init
A command SHALL keep the index in `.ctx/local/index.json` when `.ctx/index.json` does not exist and the `.gitignore` of the root does not list it. Git ignores that folder. `specctx build` SHALL always write `.ctx/index.json`. REQ-IDX-004 holds for both places. A write by spec-ctx drops both files.

Refs: REQ-IDX-001, REQ-JRN-003

#### Scenario: SCN-IDX-031-1 Clean tree
- **WHEN** `context` runs twice in a git project that never ran `init`
- **THEN** `git status --porcelain` prints nothing, and the second run does not print `index rebuilt`

#### Scenario: SCN-IDX-031-2 After init
- **WHEN** `.gitignore` lists `.ctx/index.json`, or that file exists
- **THEN** the command reads and writes `.ctx/index.json` and makes no `.ctx/local/index.json`

#### Scenario: SCN-IDX-031-3 Archive with no spec to write
- **WHEN** `archive` moves a change whose delta the main specs already hold
- **THEN** the next command rebuilds the index, and no output names the old folder

## MODIFIED Requirements

### Requirement: REQ-IDX-014 Index clock
`build` SHALL read the file system clock (T0) before its walk, with a temp file in `.ctx/` that it creates, stats, and deletes. The walk SHALL skip `.ctx`. `build` SHALL set the mtime of the index file to T0. The index SHALL hold no clock reading. A load SHALL treat the index as stale when the newest mtime is not older than the index mtime. If the newest mtime is 0 to 50 ms after T0, `build` SHALL wait until the file clock passes it, then take T0 again.

Refs: REQ-IDX-004, REQ-IDX-031, ADR-003

#### Scenario: SCN-IDX-014-1 Index mtime and bytes
- **WHEN** `build` runs twice on one tree
- **THEN** the two `index.json` files are byte-identical and hold no clock reading. Their mtime is at or before the mtime of the first write after the build

#### Scenario: SCN-IDX-014-2 Edit during the build
- **WHEN** the newest file of the tree has an mtime at or after the index mtime, as after an edit while `build` ran
- **THEN** the next `specctx query x` prints `index rebuilt` on stderr, and a second query prints nothing

#### Scenario: SCN-IDX-014-3 Restored mtimes
- **WHEN** a file is restored with an old mtime and the file count stays the same
- **THEN** the load does not rebuild, and a changed count still does

#### Scenario: SCN-IDX-014-4 Index mtime is the reading of the build
- **WHEN** `build` runs on a tree whose files are older than the clock
- **THEN** the mtime of `.ctx/index.json` is a whole millisecond between two file clock readings. One reading comes before the build and one after. `setMtimeMs` then `mtimeMsOf` returns the same value

#### Scenario: SCN-IDX-014-5 A file just after the clock
- **WHEN** a file is dated 10 ms after the file clock, `build` runs, and `specctx query x` runs
- **THEN** stderr does not contain `index rebuilt`
