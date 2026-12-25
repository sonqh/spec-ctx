# spec-governance delta

## MODIFIED Requirements

### Requirement: REQ-GOV-009 Archive guidance of this repository
`operations.archive.guidance` in `openspec/config.yaml` of this repository SHALL hold three steps: `check --strict` before the archive, `check --strict` after it, and one `bun run ci:local` before the push. A rule for tasks SHALL say that no Verify holds that run. `CHANGELOG.md`, `docs/metrics/`, and the numbers in `README.md` SHALL change only for a release, as `docs/CONTRIBUTING.md` says. No line SHALL name the OpenSpec CLI.

Refs: REQ-SKL-003, REQ-SKL-016, REQ-GOV-004, REQ-STAT-010

#### Scenario: SCN-GOV-009-1 Guidance names every step
- **WHEN** the test reads `operations.archive.guidance` in `openspec/config.yaml`
- **THEN** it finds the three steps in this order and no other line. No line names `openspec validate`, `CHANGELOG.md`, `README.md`, `docs/metrics/`, or `docs/verification/`

#### Scenario: SCN-GOV-009-2 The rule for tasks
- **WHEN** the test reads `rules.tasks` in `openspec/config.yaml`
- **THEN** one rule says that a Verify runs only the tests of its task, and that no Verify holds `bun run ci:local`

#### Scenario: SCN-GOV-009-3 The release steps
- **WHEN** the test reads `## Release` in `docs/CONTRIBUTING.md`
- **THEN** it names `openspec/changes/archive/`, the pull requests, `CHANGELOG.md`, `node dist/cli.js stats --write`, `package.json`, `src/version.ts`, and the subject `release:`. `README.md` has no `Archived:` line
