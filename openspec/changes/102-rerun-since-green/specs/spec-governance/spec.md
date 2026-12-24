## MODIFIED Requirements

### Requirement: REQ-GOV-010 CI rerun job
`.github/workflows/ci.yml` SHALL have a job `rerun` that runs on `pull_request` only, with `permissions: contents: read`. It SHALL check out with `fetch-depth: 0`, install and build, then run the local action with `rerun: true`, the `base` that REQ-GOV-033 picks, and `specctx: node dist/cli.js`.

Refs: REQ-DIST-010, REQ-GOV-005, REQ-GOV-033

#### Scenario: SCN-GOV-010-1 Job shape
- **WHEN** a reader opens the `rerun` job of `ci.yml`
- **THEN** it has the `pull_request` guard, `contents: read`, `fetch-depth: 0`, and a `uses: ./` step with the three inputs

#### Scenario: SCN-GOV-010-2 Push to main
- **WHEN** a push lands on `main`
- **THEN** the `rerun` job does not run

## ADDED Requirements

### Requirement: REQ-GOV-033 Rerun since the last green run
A green `rerun` job SHALL record its commit under a digest of the code. Code is each tracked file outside `openspec/`, `decisions/`, `docs/`, `.ctx/`, and the root markdown files. The base SHALL be the newest commit that the pull request recorded for the digest of HEAD. When there is none, or a scenario below refuses it, the base SHALL be `origin/<base branch>`.

Refs: REQ-GOV-005, REQ-GOV-010, REQ-GOV-025, REQ-VER-005, ADR-016

#### Scenario: SCN-GOV-033-1 Only specs
- **WHEN** a push after a green run changes a spec, moves a change to the archive, and closes one more task
- **AND** a reverify wrote the evidence of an old task again with the same result
- **THEN** the base is the green commit, so `rerun` runs the one task

#### Scenario: SCN-GOV-033-2 Code
- **WHEN** a push changes a file under `src/`, `scripts/`, `skills/`, or `.github/`
- **THEN** the digest is different, and the base is `origin/main`

#### Scenario: SCN-GOV-033-3 An old task
- **WHEN** a push changes, adds, or removes a ticked line of a task that the green commit closed
- **THEN** the base is `origin/main`. It is the same when the command, the exit code, the cwd, or the kind in its evidence changed, or when the evidence is gone

#### Scenario: SCN-GOV-033-4 No good record
- **WHEN** there is no record, the last run was red or cancelled, or a force push removed the green commit
- **THEN** the base is `origin/main`

#### Scenario: SCN-GOV-033-5 No test job
- **WHEN** the pull request changes no file that starts the `code` job of REQ-GOV-005
- **THEN** the base is `origin/main`, because no other job runs the tests

#### Scenario: SCN-GOV-033-6 New commits on main
- **WHEN** `main` has a commit that the green commit does not contain
- **THEN** the base is `origin/main`

### Requirement: REQ-GOV-034 Fewer pushes
`CLAUDE.md` SHALL tell an agent to put the plan, the build, and the archive of a change into as few pushes as possible. With an open pull request, it SHALL also tell the agent not to push while CI runs.

Refs: REQ-GOV-005, REQ-GOV-033

#### Scenario: SCN-GOV-034-1 The rule
- **WHEN** an agent reads the workflow section of `CLAUDE.md`
- **THEN** it finds both rules
