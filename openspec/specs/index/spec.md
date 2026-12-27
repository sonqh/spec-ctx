# index Specification

## Purpose
The index is the single source every other command reads. It records every ID in the project, where it lives, which copy is canonical, and what links it has.

## Requirements

### Requirement: REQ-IDX-001 Index sources
`specctx build` SHALL scan the paths listed in `spec-ctx.toml` under `[scan]`: `specs`, `changes`, `decisions`, `code`, `tests`. Defaults: `openspec/specs/**/*.md`, `openspec/changes/**/*.md`, `decisions/*.md`, `src/**`, `tests/**`. It SHALL skip `node_modules/**`, `.git/**`, and the `ignore` globs from config. It SHALL extract every ID that matches ADR-002, every `Refs:` line, every design decision bullet, and write `.ctx/index.json`.

Refs: ADR-002

#### Scenario: SCN-IDX-001-1 Clean build
- **WHEN** `specctx build` runs on the parity fixture
- **THEN** `.ctx/index.json` exists and holds every REQ, SCN, ADR, task, and decision ID present in the files

#### Scenario: SCN-IDX-001-2 Code and test tags
- **WHEN** `src/a.ts` has `// REQ-IDX-002` and `tests/a.test.ts` has `// Covers: REQ-IDX-002`
- **THEN** the index records `src/a.ts` as `code` for REQ-IDX-002 and `tests/a.test.ts` as `test` for it

#### Scenario: SCN-IDX-001-3 Ignore globs
- **WHEN** config lists `tests/fixtures/**` under `ignore`
- **THEN** no entry has a `file` under `tests/fixtures/`

### Requirement: REQ-IDX-002 Record shape
Each entry SHALL have `id`, `kind` (`req`, `scn`, `adr`, `decision`, `task`, `code`, `test`), `file`, `line`, `title`, `text`, `change`, `status`, `canonical`, `refs`. `status` SHALL be one of `active`, `modified`, `removed`, `archived`, `done`, `open`. `text` SHALL hold the lower-cased body for req, scn, and decision and be empty otherwise. The file SHALL be JSON sorted by `id` then `file`, two-space indent, trailing newline, with a `scanned` record (`count`, `digest`, `newest_mtime_ms`).

#### Scenario: SCN-IDX-002-1 Deterministic output
- **WHEN** `specctx build` runs twice without file changes
- **THEN** `.ctx/index.json` is byte-identical

#### Scenario: SCN-IDX-002-2 Text field
- **WHEN** a requirement body contains `push to main`
- **THEN** its entry's `text` contains `push to main`

#### Scenario: SCN-IDX-002-3 Parity with the Python engine
- **WHEN** both engines build the parity fixture
- **THEN** the two index files are byte-identical

### Requirement: REQ-IDX-003 One canonical entry per ID
For each REQ, SCN, and ADR ID the index SHALL mark exactly one entry `canonical: true`. Order: an active change (ADDED or MODIFIED block), then `openspec/specs/`, then `openspec/changes/archive/`. An entry under a `## MODIFIED` header SHALL have `status: modified`. An entry under `## REMOVED` SHALL have `status: removed` and never be canonical. Decisions SHALL be canonical in the change that holds them.

Refs: ADR-002

#### Scenario: SCN-IDX-003-1 Main wins over archive
- **WHEN** an ID exists in `openspec/specs/` and in an archive and in no active change
- **THEN** only the `openspec/specs/` entry is canonical

#### Scenario: SCN-IDX-003-2 Pending change wins over main
- **WHEN** an active change has the ID under `## MODIFIED Requirements`
- **THEN** that entry is canonical with `status: modified`

#### Scenario: SCN-IDX-003-3 Count
- **WHEN** `specctx build` runs
- **THEN** the count of canonical REQ entries equals the count of distinct REQ IDs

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

### Requirement: REQ-IDX-005 Change key
Every change folder SHALL have a key. When the folder name matches `^(\d+)-`, the key SHALL be the digits. Otherwise the key SHALL be the full folder name. Task IDs SHALL be `<key>/<group>.<n>` and design decision IDs `<key>/D<n>`. Every command and flag that accepts a key SHALL also accept the full folder name and resolve it to the same entries.

Refs: ADR-002

#### Scenario: SCN-IDX-005-1 Numbered folder
- **WHEN** the change folder is `003-distribution`
- **THEN** task 3.3 has the ID `003/3.3`

#### Scenario: SCN-IDX-005-2 Kebab-case folder
- **WHEN** the change folder is `add-mfa`
- **THEN** task 1.1 has the ID `add-mfa/1.1`

#### Scenario: SCN-IDX-005-3 Full name as alias
- **WHEN** `specctx task start 003-distribution/3.3` runs
- **THEN** it starts the task `003/3.3`

#### Scenario: SCN-IDX-005-4 Two kebab-case changes
- **WHEN** `add-mfa` and `add-sso` are both active and each has task 1.1
- **THEN** the index holds `add-mfa/1.1` and `add-sso/1.1` and `task done add-sso/1.1` closes the second one

### Requirement: REQ-IDX-006 Bracketed IDs in headers
The scan SHALL read the ID of a requirement or scenario header in two forms: bare, `REQ-UA-001 Name`, and in square brackets, `[REQ-UA-001] Name`. This holds in main specs, deltas, and archives. Both forms SHALL give the same ID and the same title, without the brackets or the ID. A delta in one form matches a main entry in the other form by REQ-IDX-003. A bracket that holds no spec-ctx ID is not an ID.

Refs: REQ-IDX-003, ADR-002

#### Scenario: SCN-IDX-006-1 Bracketed main header
- **WHEN** a main spec has `### Requirement: [REQ-UA-001] Session timeout`
- **THEN** the index holds `REQ-UA-001` with the title `Session timeout` and no `missing-id`

#### Scenario: SCN-IDX-006-2 Bracketed delta of a bare main header
- **WHEN** main has `REQ-UA-001 Session timeout` and an active change has a MODIFIED block with `[REQ-UA-001] Session timeout`
- **THEN** the index holds one ID, `check` reports no `duplicate-id`, and the delta entry is canonical with status `modified`

#### Scenario: SCN-IDX-006-3 Bracketed scenario under a bracketed requirement
- **WHEN** `#### Scenario: [SCN-UA-001-1] Idle user` follows `### Requirement: [REQ-UA-001] Session timeout`
- **THEN** the scenario links to `REQ-UA-001` and `check` reports no `scenario-id-mismatch`

#### Scenario: SCN-IDX-006-4 Bracket without a spec-ctx ID
- **WHEN** a main spec has `### Requirement: [AUTH-3] Users sign in` or `### Requirement: [draft] Name`
- **THEN** `check` reports `missing-id` for each header

### Requirement: REQ-IDX-007 Covers tag reads the whole line
After `Covers:` in a test file, `specctx build` SHALL read the rest of the line. It SHALL record every REQ ID on it, with a word boundary on both sides. Spaces, commas, and `;` separate IDs. An SCN ID on the line SHALL not hide a REQ ID. `REQ-AB-0011` SHALL not match `REQ-AB-001`.

Refs: REQ-IDX-001

#### Scenario: SCN-IDX-007-1 Mixed IDs and separators
- **WHEN** a test line is `Covers: SCN-AB-001-1, REQ-AB-001 REQ-AB-002; REQ-AB-003`
- **THEN** the index records test entries for REQ-AB-001, REQ-AB-002, and REQ-AB-003

#### Scenario: SCN-IDX-007-2 SCN first
- **WHEN** a test line starts the list with an SCN ID and then names a REQ ID
- **THEN** the REQ ID gets a test entry and `check --strict` reports no `uncovered` for it

#### Scenario: SCN-IDX-007-3 Four digit suffix
- **WHEN** a test line is `Covers: REQ-AB-0011`
- **THEN** the index records no test entry for REQ-AB-001

### Requirement: REQ-IDX-008 Code tag reads every REQ ID
`specctx build` SHALL record a code entry for every REQ ID on a code tag line. A tag line has a comment marker (`//`, `#`, `/*`, or `*`) and then a REQ ID. Every REQ ID after the marker counts, with a word boundary on both sides. `REQ-AB-0011` SHALL not match `REQ-AB-001`. A `Covers:` line is not a code tag.

Refs: REQ-IDX-001, REQ-IDX-007

#### Scenario: SCN-IDX-008-1 Two IDs on one line
- **WHEN** a code line is `// REQ-AB-001, REQ-AB-002 note`
- **THEN** the index records a code entry for REQ-AB-001 and one for REQ-AB-002

#### Scenario: SCN-IDX-008-2 Boundary and Covers
- **WHEN** a code line is `// REQ-AB-001 REQ-AB-0021` or a test line is `// Covers: REQ-AB-001`
- **THEN** the first line records REQ-AB-001 only, and the Covers line records no code entry

### Requirement: REQ-IDX-009 Task paths
For a task of any change, active or archived, `specctx build` SHALL record the paths that its line names in backticks. A path is a code span with no space and no `*` that holds a `/` or a `.`. `./` at the start of a path does not count. The index stores them in `paths` of the task entry and omits the key when it is empty.

Refs: REQ-IDX-001

#### Scenario: SCN-IDX-009-1 Paths of an active task
- **WHEN** an active task line names `src/a.ts`, `./b.md`, `bun test`, and `src/**`
- **THEN** the task entry has `paths` equal to `src/a.ts` and `b.md`

#### Scenario: SCN-IDX-009-2 Archived task
- **WHEN** a task line under `openspec/changes/archive/` names `src/a.ts`
- **THEN** the task entry has `paths` equal to `src/a.ts`

### Requirement: REQ-IDX-010 Change and capability entries
`build` SHALL write a `change` entry for each change folder, with the ID `change/<key>`. It SHALL write a `cap` entry for each capability that has a `specs/<cap>/spec.md` file, with the ID `cap/<name>`. Both kinds join the kind list of REQ-IDX-002. Both are canonical, and `check` ignores them. The index SHALL hold no `delta:`, `cap:`, or `main:` link. Those edges come from the `change`, `file`, and `status` fields at query time.

Refs: REQ-IDX-002, ADR-006

#### Scenario: SCN-IDX-010-1 Change entry
- **WHEN** change `009-add-x` holds a delta spec for capability `thing` with REQ-TH-001
- **THEN** the index holds `change/009` with a file in that folder, and no entry holds a `delta:`, `cap:`, or `main:` link

#### Scenario: SCN-IDX-010-2 Capability entry
- **WHEN** `openspec/specs/thing/spec.md` exists and an active change also holds a delta spec for `thing`
- **THEN** the index holds one `cap/thing` entry with the main spec file, and a second build writes the same entries

### Requirement: REQ-IDX-012 Design links
A task SHALL carry a `design:<key>/D<n>` link in its `links` list for each design decision that its line names. The name is a full ID like `045/D2`, or a bare `D3` that names a decision of its own change. A name with no matching decision SHALL make no link. This is the only link the index stores.

Refs: REQ-IDX-009, REQ-IDX-010

#### Scenario: SCN-IDX-012-1 Full and bare names
- **WHEN** a task of change `009-add-x` says `per 008/D2` and `D3`, and both decisions exist
- **THEN** the task entry has the links `design:008/D2` and `design:009/D3`

#### Scenario: SCN-IDX-012-2 No such decision
- **WHEN** a task line names `D9` and its change has no ninth decision
- **THEN** the task entry has no `design:` link

### Requirement: REQ-IDX-013 One change entry per key
Two change folders with the same key SHALL give one `change/<key>` entry. An active folder wins over an archived one. Among active folders the smaller folder name wins. Among archived folders the newest date prefix wins, then the smaller folder name.

Refs: REQ-IDX-010, REQ-IDX-005

#### Scenario: SCN-IDX-013-1 Active wins
- **WHEN** the folders `openspec/changes/009-add-x` and `openspec/changes/archive/2026-01-02-009-old` both exist
- **THEN** the index holds one `change/009` entry with a file in `009-add-x`

#### Scenario: SCN-IDX-013-2 Newest archive wins
- **WHEN** only the archived folders `2026-01-02-009-old` and `2026-03-04-009-new` exist
- **THEN** the index holds one `change/009` entry with a file in the folder dated 2026-03-04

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
- **THEN** the load rebuilds, because the digest differs (REQ-IDX-032), and a changed count rebuilds too

#### Scenario: SCN-IDX-014-4 Index mtime is the reading of the build
- **WHEN** `build` runs on a tree whose files are older than the clock
- **THEN** the mtime of `.ctx/index.json` is a whole millisecond between two file clock readings. One reading comes before the build and one after. `setMtimeMs` then `mtimeMsOf` returns the same value

#### Scenario: SCN-IDX-014-5 A file just after the clock
- **WHEN** a file is dated 10 ms after the file clock, `build` runs, and `specctx query x` runs
- **THEN** stderr does not contain `index rebuilt`

### Requirement: REQ-IDX-015 Change name under a custom glob
The scan SHALL name a change from the first folder under the fixed prefix of a `[scan] changes` glob. The first glob in list order that matches the path and yields a folder wins. The fixed prefix is the literal path before the first wildcard. After an `archive/` folder, the change is the next folder without its date prefix. Any other path has the change `main`.

Refs: REQ-IDX-005, REQ-IDX-001

#### Scenario: SCN-IDX-015-1 Two folders under a custom prefix
- **WHEN** `[scan] changes` is `["work/changes/**/*.md"]` and `work/changes/a` and `work/changes/b` each have a task 1.1
- **THEN** the index holds `a/1.1` and `b/1.1` and no `main/1.1`

#### Scenario: SCN-IDX-015-2 Archived folder under a custom prefix
- **WHEN** `work/changes/archive/2026-11-01-old/tasks.md` has a task 1.1
- **THEN** its change is `old`, its status is `archived`, and its ID is `old/1.1`

#### Scenario: SCN-IDX-015-3 File with no change folder
- **WHEN** `work/changes/notes.md` holds a task, or a glob has no fixed prefix
- **THEN** the change of that entry is `main`

#### Scenario: SCN-IDX-015-4 Two globs
- **WHEN** `[scan] changes` lists `work/changes/**/*.md` and `team/plans/**/*.md`
- **THEN** a file of each prefix takes its change name from the first folder under its own prefix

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

### Requirement: REQ-IDX-025 One ID grammar
One module under `src/` SHALL declare the patterns of `REQ`, `SCN`, and `ADR` IDs and of the capability code. No other `.ts` file under `src/`, except the generated assets, SHALL declare one. Each such file SHALL build its forms from that module. The module SHALL import nothing.

Refs: REQ-IDX-001, ADR-016

#### Scenario: SCN-IDX-025-1 No second copy
- **WHEN** the test reads each `.ts` file under `src/`, except the module and the generated assets
- **THEN** no file declares an ID pattern

#### Scenario: SCN-IDX-025-2 A new copy
- **WHEN** a file holds its own copy of a pattern, as a regular expression, as a string, or with a character class
- **THEN** the test fails and names the file and the line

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

### Requirement: REQ-IDX-032 Scan digest
The `scanned` record SHALL hold a `digest`, the SHA-256 of the `[scan]` table, the task pattern, and the path, size, and mtime of each scanned file. A symlink adds its target. The walk SHALL read no file contents for it. A build SHALL take the record before it reads the first file. An index with another digest SHALL be stale, as on a mismatch of REQ-IDX-004.

Refs: REQ-IDX-002, REQ-IDX-004, REQ-IDX-014

#### Scenario: SCN-IDX-032-1 A renamed or moved folder
- **WHEN** after a build a change folder gets another name, or moves into the archive, and each file keeps its mtime
- **THEN** the next `context` prints `index rebuilt`. A task of the new name gives its answer, and a task of the old name is an unknown ID with exit 2

#### Scenario: SCN-IDX-032-2 An edit of the scan globs
- **WHEN** after a build only `[scan] tests` changes, to name `src/**/*.spec.ts`, and `src/**` already matched that file
- **THEN** the next `related` prints `index rebuilt` and lists the `Covers:` line of the file as a test

#### Scenario: SCN-IDX-032-3 The index of an older version
- **WHEN** the index holds no `digest`, as one of release 0.8.0
- **THEN** the next command rebuilds it once, and the command after it prints nothing on stderr

#### Scenario: SCN-IDX-032-4 A change during a build
- **WHEN** an older file takes the place of a scanned file at any moment of a build
- **THEN** the next command gives the text of the older file

#### Scenario: SCN-IDX-032-5 Another link target
- **WHEN** after a build a scanned symlink points to another file with the same size and mtime
- **THEN** the next `related` prints `index rebuilt` and shows the tags of the other file
