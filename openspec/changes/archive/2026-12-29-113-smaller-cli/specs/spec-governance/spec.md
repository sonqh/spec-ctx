## MODIFIED Requirements

### Requirement: REQ-GOV-003 Writing style and gates
Every markdown file SHALL pass both linters of `scripts/lint/` (REQ-LINT-005). CI SHALL run them on each push. The pre-commit hook SHALL run them on the staged files, and `specctx check --strict`, which holds the native validate. It SHALL not start the OpenSpec CLI, because that CLI refuses a change with only its proposal.

Refs: ADR-005, REQ-CHK-029, REQ-LINT-005

#### Scenario: SCN-GOV-003-1 CI gate
- **WHEN** a push adds a markdown file with a semicolon
- **THEN** the `specs` CI job fails

#### Scenario: SCN-GOV-003-2 Hook at the proposal stop
- **WHEN** the pre-commit hook runs on a commit that adds only the `proposal.md` of a change and its `.openspec.yaml`
- **THEN** the hook exits 0 and starts no `npx` and no `openspec`

### Requirement: REQ-GOV-009 Archive guidance of this repository
`operations.archive.guidance` in `openspec/config.yaml` of this repository SHALL hold three steps: `check --strict` before the archive, `check --strict` after it, and one `bun run ci:local` before the push. A rule for tasks SHALL say that no Verify holds that run. `CHANGELOG.md` SHALL change only for a release, as `docs/CONTRIBUTING.md` says. No line SHALL name the OpenSpec CLI.

Refs: REQ-SKL-003, REQ-SKL-016, REQ-GOV-004

#### Scenario: SCN-GOV-009-1 Guidance names every step
- **WHEN** the test reads `operations.archive.guidance` in `openspec/config.yaml`
- **THEN** it finds the three steps in this order and no other line. No line names `openspec validate`, `CHANGELOG.md`, `README.md`, `docs/metrics/`, or `docs/verification/`

#### Scenario: SCN-GOV-009-2 The rule for tasks
- **WHEN** the test reads `rules.tasks` in `openspec/config.yaml`
- **THEN** one rule says that a Verify runs only the tests of its task, and that no Verify holds `bun run ci:local`

#### Scenario: SCN-GOV-009-3 The release steps
- **WHEN** the test reads `## Release` in `docs/CONTRIBUTING.md`
- **THEN** it has a command for the archived proposals and one for the merged pull requests. It names `CHANGELOG.md`, `README.md`, `package.json`, `src/version.ts`, and the subject `release:`. It names no `stats`. `README.md` has no `Archived:` line
