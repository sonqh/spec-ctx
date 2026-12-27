## MODIFIED Requirements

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

## ADDED Requirements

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
