## MODIFIED Requirements

### Requirement: REQ-GOV-015 No OpenSpec CLI in CI
`scripts/no-openspec.sh` SHALL set up a shim directory with `openspec` and `npx`. A call to `openspec`, or to `npx` with `openspec` or `fission-ai` in its arguments, SHALL write a marker and exit 127. `scripts/ci-local.sh` and `ci.yml` SHALL put the directory first on the PATH before the test steps and assert no marker after them. No other script SHALL run OpenSpec, but the four `scripts/record-*-goldens.mjs`, which pin 2.2.0.

Refs: ADR-011, REQ-GOV-004, REQ-DIST-021

#### Scenario: SCN-GOV-015-1 Clean run
- **WHEN** `bash scripts/ci-local.sh` runs its steps with the shim first on the PATH
- **THEN** no marker file exists after the last step and the script exits 0

#### Scenario: SCN-GOV-015-2 A call is caught
- **WHEN** `bash scripts/no-openspec.sh selftest` calls `npx -y @fission-ai/openspec@latest` and `openspec`, and a plain `npx --version`
- **THEN** it uses its own temp shim and marker directories. The two OpenSpec calls write markers and exit 127. The plain call passes through. The script exits 0

#### Scenario: SCN-GOV-015-3 Wired into CI
- **WHEN** the test reads `scripts/ci-local.sh`, `.github/workflows/ci.yml`, `tests/`, and `scripts/`
- **THEN** both files name `scripts/no-openspec.sh`, and no other file runs `npx` or `openspec` against OpenSpec except the four recorder scripts

## ADDED Requirements

### Requirement: REQ-GOV-020 Companion wording
No user-facing file SHALL say that spec-ctx needs no OpenSpec CLI. The guide and the reference SHALL say that it works with or without the CLI. The files are the README, the `docs/` pages that are not dated records, the skills and their copies, and the help text. They also include the `package.json` description, `CLAUDE.md`, and the `## Unreleased` section of `CHANGELOG.md`.

Refs: ADR-014, REQ-GOV-016

#### Scenario: SCN-GOV-020-1 No needs-nothing wording
- **WHEN** the test reads the listed files
- **THEN** none holds `needs no OpenSpec`, `No OpenSpec CLI needed`, `No OpenSpec CLI required`, `starts no OpenSpec`, or `No OpenSpec program runs`

#### Scenario: SCN-GOV-020-2 The companion sentence
- **WHEN** the test reads `docs/getting-started.md`, `docs/reference.md`, and `package.json`
- **THEN** the guide and the reference say `with or without the OpenSpec CLI`, and the `description` names OpenSpec requirements

#### Scenario: SCN-GOV-020-3 Bug link and no endorsement wording
- **WHEN** the test reads `src/cli/upstream.ts` and the files of SCN-GOV-020-1
- **THEN** the bug link names `github.com/sonqh/spec-ctx` and never the OpenSpec repository, and no file says `official`, `endorsed`, or `supported by OpenSpec`
