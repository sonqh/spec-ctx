# cli Specification

## Purpose
One binary, `specctx`, with short help in Strict STE and stable exit codes.

## Requirements

### Requirement: REQ-CLI-001 Commands and flags
`specctx` SHALL expose `build`, `status`, `next`, `query`, `related`, `bundle`, `check`, `id new`, `id retire`, `task next`, `task start`, `task verify`, `task done`, `task reopen`, `handoff write`, `handoff ask`, `handoff resolve`, `init`, `adopt`, `baseline write`, `baseline prune`. Global flags: `--root <path>`, `--json`, `--help`, `--version`. Help SHALL group them under `Read`, `Write`, and `Setup`.

#### Scenario: SCN-CLI-001-1 Version
- **WHEN** `specctx --version` runs
- **THEN** stdout is the version and a newline, exit 0

#### Scenario: SCN-CLI-001-2 Root discovery
- **WHEN** `specctx status` runs from `src/deep/dir` of a project
- **THEN** it uses the project root and prints the same as from the root

#### Scenario: SCN-CLI-001-3 Nothing active
- **WHEN** every change is archived
- **THEN** `status` prints `no active change` and the last archived change, ordered by the `archived` time in each `.openspec.yaml` and then by folder name

#### Scenario: SCN-CLI-001-4 Help groups
- **WHEN** `specctx --help` runs
- **THEN** the output has the headers `Read`, `Write`, and `Setup`

#### Scenario: SCN-CLI-001-5 Adopt commands in Setup
- **WHEN** `specctx --help` runs
- **THEN** `adopt`, `baseline write`, and `baseline prune` appear under `Setup`, and no line names `task backfill`

#### Scenario: SCN-CLI-001-6 Stats under Read
- **WHEN** `specctx --help` runs, and then `specctx stats`, `specctx lint tells a.md`, and `specctx lint ste a.md`
- **THEN** the help names no `stats` and no `lint`, and each of the three commands exits 2 with the command list

#### Scenario: SCN-CLI-001-7 Same day archives
- **WHEN** 005 and 006 were archived on one day and 005 later than 006
- **THEN** `status` prints `last archived: 005-metrics`

#### Scenario: SCN-CLI-001-8 Next under Read
- **WHEN** `specctx --help` runs
- **THEN** `next` appears under `Read` with the flag `--change <name>`, `specctx next --help` prints that page only, and the unknown command list names `next`

### Requirement: REQ-CLI-002 Exit codes and output style
Exit codes: 0 ok, 1 findings or drift, 2 usage or missing input, 3 internal error. Human output SHALL be one line per item, no color when stdout is not a TTY, no emoji. `--json` SHALL print one JSON document on stdout and nothing else. Help text SHALL pass the linter `ste` of this repository with baseline 0.

#### Scenario: SCN-CLI-002-1 Unknown command
- **WHEN** `specctx frobnicate` runs
- **THEN** it exits 2 and prints the command list

#### Scenario: SCN-CLI-002-2 JSON only
- **WHEN** `specctx check --json` runs
- **THEN** stdout parses as JSON and stderr is empty

### Requirement: REQ-CLI-003 Fast startup
`specctx --version` SHALL load no module from `src/index/`, `src/graph/`, or `src/check/`. Each command SHALL import its module inside its action.

Refs: ADR-001

#### Scenario: SCN-CLI-003-1 Module list
- **WHEN** the startup test records modules loaded by `--version`
- **THEN** none is under `src/index/`, `src/graph/`, or `src/check/`

### Requirement: REQ-CLI-005 Spec length check in gate
`gate` SHALL add a fourth step after validate. It SHALL read every requirement in the deltas of active changes and report `spec-length: fail <ID> <n> chars` when the text after the header is longer than 500 characters. This is the limit strict validate applies to main specs after archive. The step SHALL exit 1 on any failure.

Refs: REQ-CLI-004

#### Scenario: SCN-CLI-005-1 Long requirement caught
- **WHEN** an active delta has a requirement of 535 characters
- **THEN** `gate` prints `spec-length: fail <ID> 535 chars` and exits 1, and `gate --strict` stops at the `check` step with a `spec-length` finding

#### Scenario: SCN-CLI-005-2 Short requirements pass
- **WHEN** every active delta requirement is at most 500 characters
- **THEN** `gate` prints `spec-length: ok`

### Requirement: REQ-CLI-006 Per command help
`specctx <cmd> --help`, `specctx <cmd> <sub> --help`, and `specctx help <cmd>` SHALL print the page of that command only: usage, one line summary, flags, exit codes, one example. All pages SHALL render from one table that also feeds `specctx --help`. Every page SHALL pass the linter `ste` of this repository with baseline 0. `help` SHALL appear in the unknown command list.

Refs: REQ-CLI-001

#### Scenario: SCN-CLI-006-1 One command
- **WHEN** `specctx task start --help` runs
- **THEN** stdout has the `task start` usage line and no line about `adopt`

#### Scenario: SCN-CLI-006-2 Lint in the same style
- **WHEN** `specctx gate --help` and `specctx status --help` run
- **THEN** both pages have the sections `Usage`, `Flags`, `Exit codes`, `Example` in that order, and `specctx help lint` exits 2

#### Scenario: SCN-CLI-006-3 Unknown command list
- **WHEN** `specctx frobnicate` runs
- **THEN** the printed command list contains `help`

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

### Requirement: REQ-CLI-004 gate command
`specctx gate [--strict]` SHALL run in order: `check` after `build`, `baseline` against the merge base, `validate` (native), `upstream` (opt in, REQ-DIST-022), and the length check. A baselined `invalid-spec` finding does not fail it. One result line per step. Stop at the first failure, exit 1. It SHALL lint no markdown. A `[gate] markdown` with a glob, or the old flag `--markdown`, SHALL give one note on stderr and change nothing else.

Refs: REQ-CHK-001, REQ-ADOPT-008

#### Scenario: SCN-CLI-004-1 Clean tree
- **WHEN** `specctx gate --strict` runs on this repository
- **THEN** it prints one `ok` line per step and exits 0

#### Scenario: SCN-CLI-004-2 Stops at first failure
- **WHEN** a spec has a dangling ref
- **THEN** `gate` prints `check: fail`, prints the findings, runs no later step, and exits 1

#### Scenario: SCN-CLI-004-3 No python
- **WHEN** `python3` is not on PATH
- **THEN** `gate --strict` passes on a clean tree

#### Scenario: SCN-CLI-004-4 Lint summary and cap
- **WHEN** 60 files each hold a dash and a semicolon, and `gate` runs
- **THEN** it exits 0 and prints no `linters:` line

#### Scenario: SCN-CLI-004-5 Globs from config
- **WHEN** `spec-ctx.toml` sets `[gate] markdown = ["docs/*.md"]`, or `gate --markdown "docs/*.md"` runs as the Action of 0.9.0 does
- **THEN** stderr has one line that says that `gate` lints no markdown, and stdout and the exit code are the same as without them. An empty list gives no note, and `help gate` does not name the flag

#### Scenario: SCN-CLI-004-6 Legacy OpenSpec key
- **WHEN** `spec-ctx.toml` sets `[gate] openspec` to a script that exits 0 and the specs are valid
- **THEN** `gate` prints `validate: ok` and then `upstream: ok`. With no such key it prints no `upstream` line. A spec with an empty `## Purpose` makes `gate --strict` fail at `check`, and plain `gate` fail at `validate: fail`

#### Scenario: SCN-CLI-004-7 Step order with the baseline
- **WHEN** `gate` runs on a project with no `.git` and passes
- **THEN** stdout reads `check: ok`, `baseline: skipped (no git repository)`, `validate: ok`, `spec-length: ok` in that order, and the gate log line has `steps` equal to `check`, `baseline`, `validate`, `spec-length`

#### Scenario: SCN-CLI-004-8 Baselined invalid-spec
- **WHEN** `baseline write` holds an `invalid-spec` finding and `gate --strict` runs
- **THEN** the `check` and `validate` steps print `ok`, and a second fault fails the `check` step

### Requirement: REQ-CLI-008 Color on a TTY
Human output SHALL use color only when stdout is a TTY, `NO_COLOR` is unset, and `TERM` is not `dumb`, or when `FORCE_COLOR` is set. Green marks a `done <task>` line. Red marks `Verify failed`, every hard finding of `check`, and `stale-evidence`. Dim marks `next:` lines and the summary line of `check`. Without color the bytes SHALL equal the output of today. `--json` SHALL never carry an escape code.

Refs: REQ-CLI-002

#### Scenario: SCN-CLI-008-1 Pipe stays plain
- **WHEN** `specctx check` runs with stdout in a pipe
- **THEN** the output holds no byte `\x1b`

#### Scenario: SCN-CLI-008-2 Forced color
- **WHEN** `FORCE_COLOR=1 specctx check --strict` runs on a tree with one hard finding
- **THEN** the finding line starts with `\x1b[31m` and the summary line starts with `\x1b[2m`

#### Scenario: SCN-CLI-008-3 NO_COLOR wins
- **WHEN** `NO_COLOR=1 FORCE_COLOR=1 specctx status` runs
- **THEN** the output holds no byte `\x1b`

### Requirement: REQ-CLI-009 Gate rerun mode
`specctx gate --rerun [--base <ref>] [--json]` SHALL run only the rerun step, and the default gate SHALL not run it. It prints one line per closed task, exits 1 on any failure, and exits 0 otherwise. It appends one line with `rerun` in `steps` to `.ctx/gate-log.jsonl` and writes no evidence. When the env holds `SPECCTX_RERUN`, it prints one line and exits 0.

Refs: REQ-CLI-004, REQ-VER-005

#### Scenario: SCN-CLI-009-1 Default gate skips the rerun
- **WHEN** `specctx gate --strict` runs
- **THEN** the gate log line has no `rerun` in `steps`, and the output has no `rerun:` line

#### Scenario: SCN-CLI-009-2 Rerun only
- **WHEN** `specctx gate --rerun` runs and every closed task passes
- **THEN** it prints one `ok` line per task, exits 0, runs no `check` or `validate` step, and the new gate log line has `steps` equal to `rerun`

#### Scenario: SCN-CLI-009-3 Recursion guard
- **WHEN** the env holds `SPECCTX_RERUN=1` and `specctx gate --rerun` runs
- **THEN** it prints one line that names the guard, runs no Verify command, and exits 0

#### Scenario: SCN-CLI-009-4 JSON object
- **WHEN** `specctx gate --rerun --json` runs
- **THEN** it prints one JSON object with the keys `base`, `merge_base`, `ok`, and `tasks`, and each task has `id`, `status`, and `kind`

#### Scenario: SCN-CLI-009-5 No evidence and a usage error
- **WHEN** `gate --rerun` runs, then `gate --rerun extra` runs
- **THEN** the first run leaves `.ctx/evidence/` unchanged, and the second exits 2

### Requirement: REQ-CLI-010 Run prefix
`[cli] run` in `spec-ctx.toml` SHALL name the prefix of every command that spec-ctx prints for a person or agent to run. The default is `specctx`. A value that is not a string with text SHALL exit 2 with `cli.run`. One function SHALL build each printed command. A source test SHALL fail on a bare `specctx <word>` string outside the help text. Help text, skills, and templates keep the bare name.

Refs: REQ-CLI-007, REQ-LOOP-001

#### Scenario: SCN-CLI-010-1 Next uses the prefix
- **WHEN** `spec-ctx.toml` sets `[cli] run = "node dist/cli.js"` and `next` runs with one open task
- **THEN** `next --json` has `command` equal to `node dist/cli.js task start <t>` and the human form ends with `next: node dist/cli.js task start <t>`. The `gate`, `cite`, `repair`, `ask`, and `archive` commands carry the prefix too. So does each part of a joined repair command

#### Scenario: SCN-CLI-010-2 Other prints use the prefix
- **WHEN** the same key holds that value and `status`, `check`, `task start`, `task done`, `adopt --dry-run`, and `init` print a command
- **THEN** these start the command with `node dist/cli.js`. They are the `next:` line of `status`, the hint of each `check` rule, and the cite hint of `task start`. They are also the usage errors that name a command, the `blocked:` line, and the `Next:` lines of `adopt` and `init`

#### Scenario: SCN-CLI-010-3 Default and bad value
- **WHEN** `spec-ctx.toml` has no `[cli]` section, or sets `run = ""` or `run = 5`
- **THEN** the first case prints `specctx` in every command, as before, and each bad value exits 2 with a line that names `cli.run`

#### Scenario: SCN-CLI-010-4 Help keeps the name
- **WHEN** `spec-ctx.toml` sets `[cli] run` and `help task start` runs
- **THEN** the page still names `specctx`, and the golden pages do not change

#### Scenario: SCN-CLI-010-5 New print cannot skip the function
- **WHEN** a source file outside the help text and the report text of `adopt` holds `specctx ` followed by a word in a string
- **THEN** the source test fails and names the file and line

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

#### Scenario: SCN-CLI-017-5 Not a project
- **WHEN** `specctx new change 001-x` runs in a root with no `spec-ctx.toml` and no `openspec/` folder
- **THEN** it exits 2 with the message of REQ-CLI-018, which names `specctx init`, and writes no file

#### Scenario: SCN-CLI-017-6 No JSON
- **WHEN** `specctx new change 001-x --json` runs
- **THEN** it exits 2 with a usage error and writes no file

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

### Requirement: REQ-CLI-019 Change number taken
`specctx new change <NNN>-<name>` SHALL exit 1 and write nothing when a change folder, active or archived, has the number `NNN`. It SHALL look in this worktree and in the places of REQ-IDS-008. stderr SHALL name the folder, the branch or the worktree that holds it, and the next free number. The same name on another branch counts as taken too. A name with no number, and a change of the same name in this worktree, SHALL follow REQ-CLI-017.

Refs: REQ-CLI-017, REQ-IDS-008, REQ-CHK-004

#### Scenario: SCN-CLI-019-1 Taken here
- **WHEN** `001-a` is archived, `002-b` is active, and `new change 002-c` runs, then `new change 001-d` runs
- **THEN** each exits 1, writes no file, names the folder that has the number, and names `003` as the next free number

#### Scenario: SCN-CLI-019-2 Taken on a branch
- **WHEN** an unmerged branch holds `openspec/changes/003-x/`, and `new change 003-y` runs
- **THEN** it exits 1, writes no file, and stderr names `003-x`, the branch, and `004`

#### Scenario: SCN-CLI-019-3 No number
- **WHEN** `new change add-auth` runs in the same project
- **THEN** it exits 0 and prints the output of REQ-CLI-017

### Requirement: REQ-CLI-020 Gate log
`specctx gate` SHALL append one JSON line to `.ctx/gate-log.jsonl` per run: `at`, `ok`, `failed_step` (or null), `duration_s`, `steps`, `strict`. `scripts/ci-local.sh` SHALL not append a second line. `next` reads the last line. A line of an older release, with the steps `lint tells` and `lint ste`, SHALL still count.

Refs: REQ-CLI-004, REQ-LOOP-011

#### Scenario: SCN-CLI-020-1 Failed step
- **WHEN** `specctx gate` fails at the `spec-length` step
- **THEN** the last log line has `ok: false` and `failed_step: "spec-length"`

#### Scenario: SCN-CLI-020-2 One line per run
- **WHEN** `bash scripts/ci-local.sh` runs once and passes
- **THEN** `.ctx/gate-log.jsonl` grows by exactly one line

#### Scenario: SCN-CLI-020-3 Strict flag
- **WHEN** `specctx gate` runs, then `specctx gate --strict` runs
- **THEN** the first log line has `strict: false` and the second has `strict: true`

#### Scenario: SCN-CLI-020-4 Line of an older release
- **WHEN** the last line has `ok: true`, `strict: true`, and the two lint steps, and nothing changed after it
- **THEN** `next` counts the gate as passed

### Requirement: REQ-CLI-021 Gate JSON
`specctx gate --json` SHALL print one JSON object with the keys `ok`, `strict`, `failed_step`, and `steps`, and no other text on stdout. `failed_step` is the name of the step that failed, or null. Each item of `steps` has `name`, `state`, and `lines`. `state` is `ok`, `skipped`, or `fail`. `lines` holds the text that the step prints without `--json`. A step that did not run has no item. The exit code and the gate log do not change.

Refs: REQ-CLI-002, REQ-CLI-004

#### Scenario: SCN-CLI-021-1 A clean project
- **WHEN** `gate --json` runs on a project with no `.git` and no fault
- **THEN** stdout is one JSON object with `ok` true and `failed_step` null, the step `baseline` has the state `skipped`, and the command exits 0

#### Scenario: SCN-CLI-021-2 A failed step
- **WHEN** a spec has a dangling ref and `gate --json` runs
- **THEN** `ok` is false, `failed_step` is `check`, the only step is `check` with the state `fail`, its `lines` name the finding, and the command exits 1
