## ADDED Requirements

### Requirement: REQ-GOV-015 No OpenSpec CLI in CI
`scripts/no-openspec.sh` SHALL set up a shim directory with `openspec` and `npx`. A call to `openspec`, or to `npx` with `openspec` or `fission-ai` in its arguments, SHALL write a marker and exit 127. `scripts/ci-local.sh` and `ci.yml` SHALL put the directory first on the PATH before the test steps and assert no marker after them. No other script SHALL run OpenSpec, but the four `scripts/record-*-goldens.mjs`, which pin 2.2.0.

Refs: ADR-011, REQ-GOV-004, REQ-DIST-020

#### Scenario: SCN-GOV-015-1 Clean run
- **WHEN** `bash scripts/ci-local.sh` runs its steps with the shim first on the PATH
- **THEN** no marker file exists after the last step and the script exits 0

#### Scenario: SCN-GOV-015-2 A call is caught
- **WHEN** `bash scripts/no-openspec.sh selftest` calls `npx -y @fission-ai/openspec@latest` and `openspec`, and a plain `npx --version`
- **THEN** it uses its own temp shim and marker directories. The two OpenSpec calls write markers and exit 127. The plain call passes through. The script exits 0

#### Scenario: SCN-GOV-015-3 Wired into CI
- **WHEN** the test reads `scripts/ci-local.sh`, `.github/workflows/ci.yml`, `tests/`, and `scripts/`
- **THEN** both files name `scripts/no-openspec.sh`, and no other file runs `npx` or `openspec` against OpenSpec except the four recorder scripts

## MODIFIED Requirements

### Requirement: REQ-GOV-009 Archive guidance of this repository
`openspec/config.yaml` of this repository SHALL list under `operations.archive.guidance` every pre-archive step. The steps are `node dist/cli.js stats --write` and its README total row, a `## Purpose` in a new capability delta, the README `Archived:` line, the change in `## Unreleased` of `CHANGELOG.md`, `docs/verification/<NNN>.md`, and `bun run ci:local`. The rebuild line SHALL name `node dist/cli.js build`. No line SHALL name the OpenSpec CLI.

Refs: REQ-SKL-003, REQ-GOV-004, REQ-STAT-010

#### Scenario: SCN-GOV-009-1 Guidance names every step
- **WHEN** the test reads `operations.archive.guidance` in `openspec/config.yaml`
- **THEN** it finds each of the steps, and it finds the lines that name `check --strict` and `Rebuild the index`, and it finds no line that names `openspec validate`. The `Rebuild the index` line names `node dist/cli.js build`

### Requirement: REQ-GOV-014 README block for an own repo
The README SHALL hold `## Try it on your own repo` after `## Quickstart`. Its bash block SHALL show `npx -y spec-ctx init --all`, `npx -y spec-ctx adopt`, and `npx -y spec-ctx context <task>` in that order. One sentence after it SHALL say that `init` prints the next command. `docs/reference.md` SHALL show the same three commands first in its existing project path.

Refs: REQ-GOV-006, REQ-ADOPT-006

#### Scenario: SCN-GOV-014-1 The block
- **WHEN** a test reads the README
- **THEN** `## Try it on your own repo` follows `## Quickstart`, and its bash block holds the three commands in order

#### Scenario: SCN-GOV-014-2 The reference
- **WHEN** a test reads `docs/reference.md`
- **THEN** the existing project path starts with `init --all`, `adopt`, and `context <task>`, and the `baseline write` and `gate --strict` lines follow under a later step
