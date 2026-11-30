## ADDED Requirements

### Requirement: REQ-GOV-015 No OpenSpec CLI in CI
`tests/gov/no-openspec.sh` SHALL run `bun run test` and `tests/parity/run.sh` with a shim directory first on the PATH. The shim holds `npx` and `openspec`, and each writes a marker file and exits 127. The script SHALL fail when a marker exists. `scripts/ci-local.sh` and `ci.yml` SHALL run it. No other test or script SHALL run `npx openspec`.

Refs: ADR-011, REQ-GOV-004, REQ-DIST-020

#### Scenario: SCN-GOV-015-1 Clean run
- **WHEN** `bash tests/gov/no-openspec.sh` runs on this repository
- **THEN** it runs the test suite and the parity script, finds no marker file, and exits 0

#### Scenario: SCN-GOV-015-2 A call is caught
- **WHEN** a test runs `npx` through the shim, as the check does in its own self test
- **THEN** the marker file exists and the script exits 1 with a line that names the call

#### Scenario: SCN-GOV-015-3 Wired into CI
- **WHEN** the test reads `scripts/ci-local.sh` and `.github/workflows/ci.yml`
- **THEN** both hold the line `bash tests/gov/no-openspec.sh`, and no line of either runs `npx` for OpenSpec

## MODIFIED Requirements

### Requirement: REQ-GOV-009 Archive guidance of this repository
`openspec/config.yaml` of this repository SHALL list under `operations.archive.guidance` every pre-archive step. The steps are `node dist/cli.js stats --write` and its README total row, a `## Purpose` in a new capability delta, the README `Archived:` line, the change in `## Unreleased` of `CHANGELOG.md`, `docs/verification/<NNN>.md`, and `bun run ci:local`. The rebuild line SHALL name `node dist/cli.js build`. No line SHALL name the OpenSpec CLI.

Refs: REQ-SKL-003, REQ-GOV-004, REQ-STAT-010

#### Scenario: SCN-GOV-009-1 Guidance names every step
- **WHEN** the test reads `operations.archive.guidance` in `openspec/config.yaml`
- **THEN** it finds each of the steps, and it finds the lines that name `check --strict` and `Rebuild the index`, and it finds no line that names `openspec validate`. The `Rebuild the index` line names `node dist/cli.js build`
