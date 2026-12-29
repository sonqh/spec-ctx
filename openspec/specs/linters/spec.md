# linters Specification

## Purpose
The two markdown linters from the ste-humanize skill, which check the writing style of this repository. The package does not hold them.

## Requirements

### Requirement: REQ-LINT-001 Same rules, same output
`specctx lint tells <file...>` and `specctx lint ste <file...>` SHALL print the same bytes as `tells-lint.py` and `ste-lint.py` of ste-humanize-skill at the commit `ORACLE_SHA` in `tests/lint/parity.sh`, for the same files and flags. Flags: `--baseline N`, `--disable <rules>`, `--json`, `--selftest`. Exit codes SHALL match. A record against an oracle checkout at another commit SHALL exit 2 and print both SHAs.

#### Scenario: SCN-LINT-001-1 Corpus parity
- **WHEN** `tests/lint/parity.sh` runs both implementations on the corpus with the CI flags
- **THEN** every output pair is identical and it prints `lint parity: <n> files identical`

#### Scenario: SCN-LINT-001-2 Selftest
- **WHEN** `specctx lint tells --selftest` and `specctx lint ste --selftest` run
- **THEN** both print the same pass counts as the Python scripts and exit 0

#### Scenario: SCN-LINT-001-3 Wrong oracle
- **WHEN** `parity.sh --record` runs with `SPECCTX_LINT_ORACLE` at a checkout whose HEAD is not `ORACLE_SHA`
- **THEN** it exits 2 and prints both SHAs

#### Scenario: SCN-LINT-001-4 Ported fixes
- **WHEN** `specctx lint tells` runs on a line `It's not just a linter — it's a gate. The team leverages it.`
- **THEN** it reports `not-x-its-y` once and `stock-word` once with the match `leverages`

### Requirement: REQ-LINT-002 Rule tables as data
Each linter SHALL hold its rules in one array of `{id, level, pattern, message}`. Every rule SHALL have a unit test with at least one matching and one non-matching line taken from the Python selftest.

#### Scenario: SCN-LINT-002-1 One test per rule
- **WHEN** the rule IDs of `src/lint/*.ts` are compared with the test names
- **THEN** every rule ID appears in a test

### Requirement: REQ-LINT-003 Gate uses the port
`gate` SHALL call the TypeScript linters and SHALL not spawn `python3`. The `linters: skipped` branch SHALL be removed. After parity holds on the corpus, `scripts/*-lint.py` SHALL be removed from the package and the repo. The README SHALL point users of the Python scripts to `specctx lint`.

Refs: REQ-CLI-004

#### Scenario: SCN-LINT-003-1 No python
- **WHEN** `gate --strict` runs with no `python3` on PATH
- **THEN** the linters run and the output has no `skipped` line

#### Scenario: SCN-LINT-003-2 Scripts gone
- **WHEN** the tree is listed after this change
- **THEN** `scripts/tells-lint.py` and `scripts/ste-lint.py` do not exist and `npm pack --dry-run` lists no `.py` file

### Requirement: REQ-LINT-004 Empty input is a usage error
When `lint tells` or `lint ste` gets no file and stdin holds only whitespace, it SHALL print `specctx lint <linter>: error: no input. Name a file or pipe text.` after the usage line on stderr and exit 2. A file with no text still lints and passes.

Refs: REQ-LINT-001, REQ-CLI-002

#### Scenario: SCN-LINT-004-1 Empty stdin
- **WHEN** `lint ste` and `lint tells` run with no file and stdin from `/dev/null`
- **THEN** each exits 2, stderr holds `error: no input`, and stdout is empty

#### Scenario: SCN-LINT-004-2 Piped text still lints
- **WHEN** `lint ste` runs with no file and stdin holds `The system reads the file.`
- **THEN** it exits 0 and prints the summary line for 5 words

#### Scenario: SCN-LINT-004-3 An empty file still passes
- **WHEN** `lint ste empty.md` runs and `empty.md` has 0 bytes
- **THEN** it exits 0
