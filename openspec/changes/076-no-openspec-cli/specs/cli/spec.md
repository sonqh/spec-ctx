## ADDED Requirements

### Requirement: REQ-CLI-018 Project root
A root SHALL be a spec-ctx project when it holds `spec-ctx.toml` or an `openspec/` folder. Any other root SHALL make every command except `init`, `--help`, and `--version` exit 2 with `not a spec-ctx project (no spec-ctx.toml or openspec/ under <root>). Run specctx init first.` and write nothing. `new change` follows the rule and makes no implicit root. No command SHALL start an OpenSpec process.

Refs: ADR-011, REQ-CLI-007, REQ-CLI-017

#### Scenario: SCN-CLI-018-1 Neither marker
- **WHEN** `specctx status` and `specctx build` run in an empty folder
- **THEN** each exits 2 with `not a spec-ctx project (no spec-ctx.toml or openspec/ under <root>). Run specctx init first.`, and the folder stays empty

#### Scenario: SCN-CLI-018-2 Config marker only
- **WHEN** `specctx status` runs in a root that holds `spec-ctx.toml` and no `openspec/` folder
- **THEN** it exits 0 and prints no project error

#### Scenario: SCN-CLI-018-3 Folder marker only
- **WHEN** `specctx status` runs in a root that holds `openspec/` and no `spec-ctx.toml`
- **THEN** it exits 0 and prints no project error

#### Scenario: SCN-CLI-018-4 Init then new change
- **WHEN** `specctx new change 001-x` runs in an empty folder, then `specctx init` runs, then `specctx new change 001-x` runs
- **THEN** the first run exits 2 and creates no `openspec/` folder, and the last run exits 0 and creates `openspec/changes/001-x/.openspec.yaml`

## MODIFIED Requirements

### Requirement: REQ-CLI-004 gate command
`specctx gate [--strict] [--markdown <globs>]` SHALL run in order: `check` after `build`, `baseline` against the merge base, `lint tells` and `lint ste` on `[gate] markdown` (`--markdown` overrides), `validate` (the native validator), and the length check. A baselined `invalid-spec` finding does not fail it. The lint step fails only when a count rises above its baseline line. One `ok`, `skipped`, or `fail` line per step. Stop at the first failure, exit 1.

Refs: REQ-CHK-001, REQ-ADOPT-008

#### Scenario: SCN-CLI-004-1 Clean tree
- **WHEN** `specctx gate --strict` runs on this repository
- **THEN** it prints one `ok` line per step and exits 0

#### Scenario: SCN-CLI-004-2 Stops at first failure
- **WHEN** a spec has a dangling ref
- **THEN** `gate` prints `check: fail`, prints the findings, runs no linter, and exits 1

#### Scenario: SCN-CLI-004-3 No python
- **WHEN** `python3` is not on PATH
- **THEN** `gate --strict` runs both linters and the output has no `skipped` line for them

#### Scenario: SCN-CLI-004-4 Lint summary and cap
- **WHEN** 60 files each gain one new dash and `gate` runs
- **THEN** the lint step prints `linters: fail, 60 new finding(s) in 60 file(s)`, then 50 detail lines of `<file>  <rule>  <current> (baseline <n>)`, then `... 10 more line(s)`, and `--json` lists all 60

#### Scenario: SCN-CLI-004-5 Globs from config
- **WHEN** `spec-ctx.toml` sets `[gate] markdown = ["docs/*.md"]` and `decisions/bad.md` has a semicolon
- **THEN** `gate` prints `linters: ok` for that file set, and `gate --markdown "decisions/*.md"` prints `linters: fail`

#### Scenario: SCN-CLI-004-6 OpenSpec command from config
- **WHEN** `spec-ctx.toml` sets `[gate] openspec = "/bin/false"` and the specs are valid
- **THEN** `gate` prints `validate: ok`, runs no process for it, and prints `note: [gate] openspec has no effect. Remove the key.` on stderr, and a spec with an empty `## Purpose` makes `gate --strict` fail at `check`, and plain `gate` fail at `validate: fail`

#### Scenario: SCN-CLI-004-7 Step order with the baseline
- **WHEN** `gate` runs on a project with no `.git` and passes
- **THEN** stdout reads `check: ok`, `baseline: skipped (no git repository)`, `linters: ok (...)`, `validate: ok`, `spec-length: ok` in that order, and the gate log line has `steps` equal to `check`, `baseline`, `lint tells`, `lint ste`, `validate`, `spec-length`

#### Scenario: SCN-CLI-004-8 Baselined invalid-spec
- **WHEN** `baseline write` holds an `invalid-spec` finding and `gate --strict` runs
- **THEN** the `check` and `validate` steps print `ok`, and a second fault fails the `check` step

### Requirement: REQ-CLI-007 Next steps and project detection
Every command except `init`, `--help`, and `--version` SHALL stop as REQ-CLI-018 says in a root that is no project. `status` SHALL end with `next: <command>` from `next`. `task next` and `adopt --dry-run` SHALL end with a `next:` line from a fixed table. `init` follows REQ-DIST-017. `init` with every file equal SHALL print `nothing to do` and exit 0. `adopt` with no header to change SHALL write no `adopt-report.md`.

Refs: REQ-LOOP-001, REQ-CLI-018

#### Scenario: SCN-CLI-007-1 Not a project
- **WHEN** `specctx status` runs in an empty folder
- **THEN** it exits 2, prints the message of REQ-CLI-018, and no `.ctx/` folder exists after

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

### Requirement: REQ-CLI-017 New change command
`specctx new change <name>` SHALL create `openspec/changes/<name>/.openspec.yaml` with `schema: spec-driven` and `created: <local date>`, as OpenSpec 2.2.0 does. It SHALL add `openspec/specs/`, `openspec/changes/archive/`, and a config with `schema: spec-driven` when none exists. It SHALL exit 1 and write nothing for a bad name, an existing change, or another schema. It SHALL start no OpenSpec process and refuse `--json`.

Refs: ADR-011, REQ-CLI-013, REQ-CLI-018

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
- **WHEN** `specctx new change 001-x` runs in a root with no `spec-ctx.toml` and no `openspec/` folder
- **THEN** it exits 2 with the message of REQ-CLI-018, which names `specctx init`, and writes no file

#### Scenario: SCN-CLI-017-6 No JSON
- **WHEN** `specctx new change 001-x --json` runs
- **THEN** it exits 2 with a usage error and writes no file
