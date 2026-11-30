## ADDED Requirements

### Requirement: REQ-CLI-013 Archive command
`specctx archive <change> [-y]` SHALL merge the delta specs of `openspec/changes/<change>/` into `openspec/specs/`. It SHALL move the folder to `openspec/changes/archive/YYYY-MM-DD-<name>/` with the local date. A name with a date prefix keeps it. Every file moves as it is, `.openspec.yaml` included. It SHALL start no OpenSpec process. An open task SHALL refuse without `-y` and warn with it. It SHALL print one line per spec and the new path.

Refs: REQ-CLI-015, ADR-011

#### Scenario: SCN-CLI-013-1 Archive moves the change
- **WHEN** `specctx archive 001-x -y` runs on a change with one delta spec and every task `[x]`
- **THEN** `openspec/specs/<cap>/spec.md` holds the merged requirements, `openspec/changes/archive/<today>-001-x/` holds every file of the change including `.openspec.yaml`, and `openspec/changes/001-x` is gone

#### Scenario: SCN-CLI-013-2 Open task
- **WHEN** a task of the change is `[ ]`, and `archive` runs without `-y`, then with `-y`
- **THEN** the first run exits 1 and writes nothing. The second prints a warning that names the count and archives

#### Scenario: SCN-CLI-013-3 Archive folder exists
- **WHEN** `openspec/changes/archive/<today>-001-x/` exists
- **THEN** `archive` exits 1 with a line that names the folder and changes no file

#### Scenario: SCN-CLI-013-4 Archive JSON
- **WHEN** `specctx archive 001-x --json` runs
- **THEN** it prints one object. `change` is the name. `archived` is the folder name. `specs` lists `{capability, added, modified, removed, renamed}` for each written spec. `warnings` lists the warnings

### Requirement: REQ-CLI-014 Archive merge
For each delta spec the merge SHALL apply RENAMED, REMOVED, MODIFIED, then ADDED, by normalized requirement name. A block keeps its place. A renamed block takes the new header in place. An added block goes last. A new capability SHALL take the `## Purpose` of its delta, or the OpenSpec placeholder when it has none. The merge SHALL keep the line ending of an existing spec, write LF for a new one, and end with one newline.

Refs: REQ-CLI-013, ADR-011

#### Scenario: SCN-CLI-014-1 Operation order
- **WHEN** one delta renames A to B, removes C, modifies D, and adds E. The main spec holds A, C, and D in that order
- **THEN** the main spec holds B, D, and E in that order, and B and D have the delta text

#### Scenario: SCN-CLI-014-2 New capability with Purpose
- **WHEN** the delta of a capability with no main spec has a `## Purpose` and one ADDED block
- **THEN** the new `spec.md` is `# <cap> Specification`, `## Purpose` with that text, and `## Requirements` with the block

#### Scenario: SCN-CLI-014-3 New capability without Purpose
- **WHEN** the same delta has no `## Purpose`
- **THEN** the new `spec.md` holds the OpenSpec placeholder Purpose with the change name

### Requirement: REQ-CLI-015 Archive refusals
`archive` SHALL exit 1 and write nothing when a pre-check of OpenSpec 2.2.0 fails. The checks cover an unpaired RENAMED line, a duplicate name, and a name in two sections. They cover a missing source or target, a dropped scenario, no delta without `skip_specs`, and a validator ERROR. A malformed target spec refuses. So does a rebuilt spec with an ERROR, such as an emptied one. It SHALL stage every file first.

Refs: REQ-CLI-013, REQ-CHK-016

#### Scenario: SCN-CLI-015-1 Refusal writes nothing
- **WHEN** a change has two deltas, the first valid and the second with an unpaired RENAMED line
- **THEN** `archive` exits 1 with a line that names the line and the missing side. No spec file, archive folder, or change file differs from before

#### Scenario: SCN-CLI-015-2 Section conflicts and missing targets
- **WHEN** a delta names one requirement in MODIFIED and REMOVED, or a MODIFIED block for a capability with no main spec
- **THEN** `archive` exits 1 with the message of OpenSpec 2.2.0 for that case, and writes nothing

#### Scenario: SCN-CLI-015-3 No delta
- **WHEN** a change has no delta spec, then the same change sets `skip_specs: true`
- **THEN** the first run exits 1 with `Change must have at least one delta`. The second moves the folder and writes no spec

#### Scenario: SCN-CLI-015-4 Write fails
- **WHEN** the write of the second of two spec files fails, and the second is a new capability
- **THEN** the first spec file has its old bytes. No new capability folder or archive parent folder remains. The change folder stays, and `archive` exits 1

#### Scenario: SCN-CLI-015-5 Invalid result
- **WHEN** a delta removes the last requirement of a main spec, or the main spec has a duplicate requirement name before the merge
- **THEN** `archive` exits 1 with the validator message and writes nothing

### Requirement: REQ-CLI-016 Archive goldens
`scripts/record-archive-goldens.mjs --record` SHALL save the result of the pinned OpenSpec 2.2.0 `archive -y` on fixture repos. `scripts/record-replay-goldens.mjs --record` SHALL save the inputs and the git result of at least 20 archived changes of this repo. They SHALL include a MODIFIED, a REMOVED, a RENAMED, and a new capability. Tests SHALL read the saved files and start no OpenSpec and no git process.

Refs: REQ-CLI-013, REQ-CHK-014

#### Scenario: SCN-CLI-016-1 Pinned goldens
- **WHEN** the test reads every `expected.json` under `tests/fixtures/archive/`
- **THEN** each names `@fission-ai/openspec@2.2.0`, and the cases include a refusal for each pre-check of REQ-CLI-015

#### Scenario: SCN-CLI-016-2 Replay set
- **WHEN** the test reads `tests/fixtures/archive-replay/`
- **THEN** it holds at least 20 changes. Each has the before, delta, and after files. The set has a MODIFIED, a REMOVED, a RENAMED, and a new capability. The native merge gives the bytes of the after file. For a change in `known-diffs.json` it gives the OpenSpec 2.2.0 bytes, and the entry has a reason and the hash

#### Scenario: SCN-CLI-016-3 No OpenSpec
- **WHEN** the archive tests run with no `openspec` or `npx` on `PATH`
- **THEN** they pass

## MODIFIED Requirements

### Requirement: REQ-CLI-007 Next steps and project detection
Every command except `init`, `--help`, and `--version` SHALL exit 2 with `not an OpenSpec project (no openspec/ under <root>)` and write nothing when `openspec/` is missing. `status` SHALL end with `next: <command>` from `next`. `task next` and `adopt --dry-run` SHALL end with a `next:` line from a fixed table. `init` follows REQ-DIST-017. `init` with every file equal SHALL print `nothing to do` and exit 0. `adopt` with no header to change SHALL write no `adopt-report.md`.

Refs: REQ-LOOP-001

#### Scenario: SCN-CLI-007-1 Not a project
- **WHEN** `specctx status` runs in an empty folder
- **THEN** it exits 2, prints the message, and no `.ctx/` folder exists after

#### Scenario: SCN-CLI-007-2 Status next step
- **WHEN** `status` runs and a task is open and no task is current
- **THEN** the last line is `next: specctx task start <t>`, with the same command as `next --json`

#### Scenario: SCN-CLI-007-3 Init twice
- **WHEN** `init --all` runs twice in a row
- **THEN** the second run prints `nothing to do` and exits 0

#### Scenario: SCN-CLI-007-4 Adopt with nothing to do
- **WHEN** `adopt` runs on a project where every header has an ID
- **THEN** it prints `nothing to adopt`, exits 0, and no `adopt-report.md` exists

#### Scenario: SCN-CLI-007-5 Status with no active change
- **WHEN** `status` runs and no folder exists under `openspec/changes/` except `archive`
- **THEN** the last line is `next: <openspec> new change <name>`, with the same command as `next --json`

#### Scenario: SCN-CLI-007-6 Status with every task done
- **WHEN** `status` runs and every task of the active change has `[x]` and evidence
- **THEN** the last line is `next: specctx gate --strict` before a passing gate, and `next: specctx archive <c> -y` after one under `[loop] archive = "auto"`. Under `"ask"` it is the archive question of REQ-LOOP-007. Each equals the command of `next --json`

#### Scenario: SCN-CLI-007-7 Status with no command
- **WHEN** `status` runs and the OpenSpec status command exits 1
- **THEN** the last line is `next: none` and `status` exits 0
