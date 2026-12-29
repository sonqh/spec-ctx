## ADDED Requirements

### Requirement: REQ-LINT-005 Linters outside the package
The two linters SHALL live in `scripts/lint/`, and the npm package SHALL hold no linter. `bun scripts/lint/md.ts` SHALL run both on the markdown of this repository with baseline 0 and without the rule `ste:synonym-rotation`. With file names it SHALL lint only those files. It SHALL print one line for each hard finding and exit 1, or print `lint: ok (<n> file(s))` and exit 0. The CI SHALL run it.

Refs: REQ-GOV-003, REQ-GOV-004, ADR-005, ADR-016

#### Scenario: SCN-LINT-005-1 One command
- **WHEN** `bun scripts/lint/md.ts bad.md` runs and `bad.md` has a semicolon
- **THEN** it prints `bad.md:1: ste:semicolon` with the match and exits 1. With no file name it reads the markdown of this repository and exits 0

#### Scenario: SCN-LINT-005-2 Not in the package
- **WHEN** the test reads `src/`, which is all that the build compiles, and the file list of `npm pack`
- **THEN** no file of a linter is in them, and no `.py` file

## MODIFIED Requirements

### Requirement: REQ-LINT-001 Same rules, same output
`bun scripts/lint/cli.ts tells <file...>` and `bun scripts/lint/cli.ts ste <file...>` SHALL print the same bytes as `tells-lint.py` and `ste-lint.py` of ste-humanize-skill at the commit `ORACLE_SHA` in `tests/lint/parity.sh`, for the same files and flags. Flags: `--baseline N`, `--disable <rules>`, `--json`, `--selftest`. Exit codes SHALL match. A record against an oracle checkout at another commit SHALL exit 2 and print both SHAs.

#### Scenario: SCN-LINT-001-1 Corpus parity
- **WHEN** `tests/lint/parity.sh` runs both implementations on the corpus with the CI flags
- **THEN** every output pair is identical and it prints `lint parity: <n> files identical`

#### Scenario: SCN-LINT-001-2 Selftest
- **WHEN** `tells --selftest` and `ste --selftest` run
- **THEN** both print the same pass counts as the Python scripts and exit 0

#### Scenario: SCN-LINT-001-3 Wrong oracle
- **WHEN** `parity.sh --record` runs with `SPECCTX_LINT_ORACLE` at a checkout whose HEAD is not `ORACLE_SHA`
- **THEN** it exits 2 and prints both SHAs

#### Scenario: SCN-LINT-001-4 Ported fixes
- **WHEN** the linter `tells` runs on a line `It's not just a linter — it's a gate. The team leverages it.`
- **THEN** it reports `not-x-its-y` once and `stock-word` once with the match `leverages`

### Requirement: REQ-LINT-002 Rule tables as data
Each linter SHALL hold its rules in one array of `{id, level, pattern, message}`. Every rule SHALL have a unit test with at least one matching and one non-matching line taken from the Python selftest.

#### Scenario: SCN-LINT-002-1 One test per rule
- **WHEN** the rule IDs of `scripts/lint/*.ts` are compared with the test names
- **THEN** every rule ID appears in a test

### Requirement: REQ-LINT-004 Empty input is a usage error
When the linter `tells` or `ste` gets no file and stdin holds only whitespace, it SHALL print `lint <linter>: error: no input. Name a file or pipe text.` after the usage line on stderr and exit 2. A file with no text still lints and passes.

Refs: REQ-LINT-001, REQ-CLI-002

#### Scenario: SCN-LINT-004-1 Empty stdin
- **WHEN** `ste` and `tells` run with no file and stdin from `/dev/null`
- **THEN** each exits 2, stderr holds `error: no input`, and stdout is empty

#### Scenario: SCN-LINT-004-2 Piped text still lints
- **WHEN** `ste` runs with no file and stdin holds `The system reads the file.`
- **THEN** it exits 0 and prints the summary line for 5 words

#### Scenario: SCN-LINT-004-3 An empty file still passes
- **WHEN** `ste empty.md` runs and `empty.md` has 0 bytes
- **THEN** it exits 0

## REMOVED Requirements

### Requirement: REQ-LINT-003 Gate uses the port
**Reason**: ADR-016 takes it out of the CLI before 1.0, because no job of spec-ctx needs it and a promise would hold it there.
**Migration**: `gate` lints no markdown. A project that wants the lint runs the scripts of the ste-humanize skill in its own CI.
