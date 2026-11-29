## ADDED Requirements

### Requirement: REQ-CLI-012 validate command
`specctx validate [<id>] [--strict] [--json]` SHALL run the native validator on every main spec and every active change, or on the one item named by `<id>`. It SHALL print one `ok` or `fail` line per item with its issues, and exit 1 when an item is not valid. `--json` SHALL print `items`, `summary`, and `version` as OpenSpec does, with no `durationMs`. It SHALL start no other process.

Refs: REQ-CHK-014, REQ-CHK-015, REQ-CHK-016, REQ-CHK-017

#### Scenario: SCN-CLI-012-1 Whole repo
- **WHEN** `specctx validate --strict` runs on this repository
- **THEN** it prints one `ok` line per item, prints `Totals`, and exits 0

#### Scenario: SCN-CLI-012-2 One item and the JSON shape
- **WHEN** `specctx validate <change> --strict --json` runs on an invalid change
- **THEN** stdout is one JSON object with `items`, `summary`, and `version`, the item has `valid` false, and the exit code is 1

#### Scenario: SCN-CLI-012-3 Unknown id
- **WHEN** `specctx validate nope` runs and no spec or change has that id
- **THEN** it exits 2 and names the missing id

#### Scenario: SCN-CLI-012-4 No OpenSpec start
- **WHEN** `validate` runs with `SPECCTX_OPENSPEC` set to a script that writes a file
- **THEN** the script does not run

## MODIFIED Requirements

### Requirement: REQ-CLI-004 gate command
`specctx gate [--strict] [--markdown <globs>]` SHALL run in order: `check` after `build`, `baseline` against the merge base, `lint tells` and `lint ste` on `[gate] markdown` (`--markdown` overrides), the native `validate`, and the length check. The lint step fails only when a count rises above its baseline line. One `ok`, `skipped`, or `fail` line per step. Stop at the first failure, exit 1. No `python3`.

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
- **WHEN** `spec-ctx.toml` sets `[gate] openspec = "/bin/false"` and a spec is valid
- **THEN** `gate` prints `validate: ok` and runs no OpenSpec command, and a spec with no `## Purpose` prints `validate: fail` and exits 1


#### Scenario: SCN-CLI-004-7 Step order with the baseline
- **WHEN** `gate` runs on a project with no `.git` and passes
- **THEN** stdout reads `check: ok`, `baseline: skipped (no git repository)`, `linters: ok (...)`, `validate: ok`, `spec-length: ok` in that order, and the gate log line has `steps` equal to `check`, `baseline`, `lint tells`, `lint ste`, `validate`, `spec-length`
