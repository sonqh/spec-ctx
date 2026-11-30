## ADDED Requirements

### Requirement: REQ-CLI-017 New change command
`specctx new change <name>` SHALL create `openspec/changes/<name>/.openspec.yaml` with `schema: spec-driven` and `created: <local date>`, as OpenSpec 2.2.0 does. It SHALL add `openspec/specs/`, `openspec/changes/archive/`, and a config with `schema: spec-driven` when none exists. It SHALL exit 1 and write nothing for a bad name, an existing change, or another schema. It SHALL start no OpenSpec process and refuse `--json`.

Refs: ADR-011, REQ-CLI-013, REQ-CLI-007

#### Scenario: SCN-CLI-017-1 Creates the layout
- **WHEN** `specctx new change 001-x` runs in a project with a config that says `schema: spec-driven`
- **THEN** it exits 0 and `openspec/changes/001-x/` holds only `.openspec.yaml`. The file equals the golden that OpenSpec 2.2.0 wrote, with the date replaced. The output names the folder and ends with `next: <run> next`

#### Scenario: SCN-CLI-017-2 Scaffold of a bare root
- **WHEN** `new change` runs where `openspec/` has no `specs/`, no `changes/archive/`, and no config. It runs again where `config.yaml` exists, and again where `config.yml` exists
- **THEN** the first run adds the two folders and a config of one line, `schema: spec-driven`, as OpenSpec 2.2.0 does. The other runs leave the existing config as it is and add no second one

#### Scenario: SCN-CLI-017-3 Refusals
- **WHEN** `new change` runs with each bad name. The names have an upper case letter, a space, a `_`, a leading hyphen, a trailing hyphen, a double hyphen, another character, or 201 characters. It also runs with an existing change, with a config that names another schema, and with no name
- **THEN** each bad name and the existing change exit 1 with the message of OpenSpec 2.2.0. The test writes its absolute path as `openspec/changes/<n>`. The other schema exits 1 with a message that names it. None changes a file. The run with no name exits 2

#### Scenario: SCN-CLI-017-5 No OpenSpec folder
- **WHEN** `specctx new change 001-x` runs in a root with no `openspec/` folder
- **THEN** it exits 2 with the message of REQ-CLI-007 and writes no file. Change 076 lifts the root rule

#### Scenario: SCN-CLI-017-6 No JSON
- **WHEN** `specctx new change 001-x --json` runs
- **THEN** it exits 2 with a usage error and writes no file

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
- **THEN** the last line is `next: <run> new change <name>`, with the same command as `next --json`

#### Scenario: SCN-CLI-007-6 Status with every task done
- **WHEN** `status` runs and every task of the active change has `[x]` and evidence
- **THEN** the last line is `next: specctx gate --strict` before a passing gate, and `next: specctx archive <c> -y` after one under `[loop] archive = "auto"`. Under `"ask"` it is the archive question of REQ-LOOP-007. Each equals the command of `next --json`

#### Scenario: SCN-CLI-007-7 Status with no command
- **WHEN** `status` runs and the active change names `schema: custom` in `.openspec.yaml`
- **THEN** the last line is `next: none` and `status` exits 0
