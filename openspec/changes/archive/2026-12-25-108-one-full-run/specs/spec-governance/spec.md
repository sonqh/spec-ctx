# spec-governance delta

## MODIFIED Requirements

### Requirement: REQ-GOV-003 Writing style and gates
Every markdown file SHALL pass `specctx lint tells --baseline 0` and `specctx lint ste --baseline 0 --disable synonym-rotation`. CI SHALL run both through `specctx gate --strict`. The pre-commit hook SHALL run both on each staged file, and `specctx check --strict`, which holds the native validate. It SHALL not start the OpenSpec CLI, because that CLI refuses a change with only its proposal.

Refs: ADR-005, REQ-CHK-029

#### Scenario: SCN-GOV-003-1 CI gate
- **WHEN** a push adds a markdown file with a semicolon
- **THEN** the `specs` CI job fails

#### Scenario: SCN-GOV-003-2 Hook at the proposal stop
- **WHEN** the pre-commit hook runs on a commit that adds only the `proposal.md` of a change and its `.openspec.yaml`
- **THEN** the hook exits 0 and starts no `npx` and no `openspec`

### Requirement: REQ-GOV-004 Local gate before push
`.githooks/pre-push` SHALL run `scripts/ci-local.sh`, which runs the same steps as the CI workflow. A failing step SHALL block the push. `SPECCTX_SKIP_PUSH_GATE=1` SHALL skip the hook and print `push gate skipped` so the skip is visible in the terminal. `CLAUDE.md` SHALL state the rule: run `bun run ci:local` before every push, except a push that holds only a plan. That one needs `gate --strict`.

Refs: REQ-GOV-003, REQ-CLI-004

#### Scenario: SCN-GOV-004-1 Blocked push
- **WHEN** a test fails and `git push` runs with the hook enabled
- **THEN** the push is rejected and the output names the failing step

#### Scenario: SCN-GOV-004-2 Same steps as CI
- **WHEN** `scripts/ci-local.sh` and `.github/workflows/ci.yml` are compared
- **THEN** every `run:` command of the `code` and `specs` jobs appears in the script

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
- **THEN** it has a command for the archived proposals and one for the merged pull requests. It names `CHANGELOG.md`, `node dist/cli.js stats --write`, `package.json`, `src/version.ts`, and the subject `release:`. `README.md` has no `Archived:` line
