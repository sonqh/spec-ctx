## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: REQ-CLI-006 Per command help
`specctx <cmd> --help`, `specctx <cmd> <sub> --help`, and `specctx help <cmd>` SHALL print the page of that command only: usage, one line summary, flags, exit codes, one example. All pages SHALL render from one table that also feeds `specctx --help`. Every page SHALL pass the linter `ste` of this repository with baseline 0. `help` SHALL appear in the unknown command list.

Refs: REQ-CLI-001

#### Scenario: SCN-CLI-006-1 One command
- **WHEN** `specctx task start --help` runs
- **THEN** stdout has the `task start` usage line and no line about `adopt`

#### Scenario: SCN-CLI-006-2 Lint in the same style
- **WHEN** `specctx gate --help` and `specctx status --help` run
- **THEN** both pages have the sections `Usage`, `Flags`, `Exit codes`, `Example` in that order, and `specctx lint --help` exits 2

#### Scenario: SCN-CLI-006-3 Unknown command list
- **WHEN** `specctx frobnicate` runs
- **THEN** the printed command list contains `help`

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

## REMOVED Requirements

### Requirement: REQ-CLI-011 Gate names the skipped lint rule
**Reason**: ADR-016 takes it out of the CLI before 1.0, because no job of spec-ctx needs it and a promise would hold it there.
**Migration**: None. `gate` has no lint step.
