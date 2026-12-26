## MODIFIED Requirements

### Requirement: REQ-GOV-006 README order
`README.md` SHALL open with a headline of at most 25 words that names `task`. It SHALL show a task context example, a quickstart for an existing project, and the other lookups before the optional workflow. It SHALL promise only what the last release does. Its figures SHALL need no edit for a release. The six demo clips remain under `docs/demo/clips/`.

Refs: REQ-GOV-003

#### Scenario: SCN-GOV-006-1 First screen
- **WHEN** a reader opens `README.md`
- **THEN** line 3 has at most 25 words and contains `task`. The picture, the context example, the quickstart, the lookup table, and the optional workflow appear in that order

#### Scenario: SCN-GOV-006-2 Maintainer content moved
- **WHEN** `grep -c "^## Develop" README.md` runs
- **THEN** it prints 0 and `docs/CONTRIBUTING.md` has that section

#### Scenario: SCN-GOV-006-3 Current ratio
- **WHEN** the test reads the picture of `README.md` and its text for a screen reader
- **THEN** both hold the same three figures, and the figure for `context` equals the default budget of the engine
- **AND** `README.md` names no file of `docs/metrics/`

#### Scenario: SCN-GOV-006-4 Graph and life cycle
- **WHEN** the test reads `docs/reference.md`
- **THEN** its `## How it finds the context` holds a fenced `mermaid` block that names `REQ-UA-004` and `Covers`, and its `## The specctx-run skill` names `specctx-bootstrap`, `specctx-next`, `specctx-done`, and `handoff write`

#### Scenario: SCN-GOV-006-5 Task context example
- **WHEN** the test reads `## See what your agent gets`
- **THEN** the example uses `context` and shows a requirement, a scenario, and tagged code and test locations

### Requirement: REQ-GOV-009 Archive guidance of this repository
`operations.archive.guidance` in `openspec/config.yaml` of this repository SHALL hold three steps: `check --strict` before the archive, `check --strict` after it, and one `bun run ci:local` before the push. A rule for tasks SHALL say that no Verify holds that run. `CHANGELOG.md` and `docs/metrics/` SHALL change only for a release, as `docs/CONTRIBUTING.md` says. No line SHALL name the OpenSpec CLI.

Refs: REQ-SKL-003, REQ-SKL-016, REQ-GOV-004, REQ-STAT-010

#### Scenario: SCN-GOV-009-1 Guidance names every step
- **WHEN** the test reads `operations.archive.guidance` in `openspec/config.yaml`
- **THEN** it finds the three steps in this order and no other line. No line names `openspec validate`, `CHANGELOG.md`, `README.md`, `docs/metrics/`, or `docs/verification/`

#### Scenario: SCN-GOV-009-2 The rule for tasks
- **WHEN** the test reads `rules.tasks` in `openspec/config.yaml`
- **THEN** one rule says that a Verify runs only the tests of its task, and that no Verify holds `bun run ci:local`

#### Scenario: SCN-GOV-009-3 The release steps
- **WHEN** the test reads `## Release` in `docs/CONTRIBUTING.md`
- **THEN** it has a command for the archived proposals and one for the merged pull requests. It names `CHANGELOG.md`, `README.md`, `node dist/cli.js stats --write`, `package.json`, `src/version.ts`, and the subject `release:`. `README.md` has no `Archived:` line

### Requirement: REQ-GOV-016 README leads with outcomes
The README SHALL have at most 180 lines. It SHALL introduce task context before the first section, and stable IDs as a benefit before the quickstart. It SHALL say that spec-ctx works with or without the OpenSpec CLI. Verification, evidence, and handoff belong in the optional workflow section.

Refs: REQ-GOV-006

#### Scenario: SCN-GOV-016-1 Tagline and CLI line
- **WHEN** the test reads `README.md`
- **THEN** the introduction names a task and no Verify command. The benefits name a stable ID, and one line says that spec-ctx works with or without the OpenSpec CLI

#### Scenario: SCN-GOV-016-2 Optional workflow and length
- **WHEN** the test reads the optional workflow section and counts the lines of `README.md`
- **THEN** the section covers `task done`, stale evidence, `check`, and `handoff write`, and the file has at most 180 lines

### Requirement: REQ-GOV-019 README states the limits of its evidence
The README SHALL say where its figures come from, and that they are self-reported. They are no independent benchmark and no claim about tokens, cost, or accuracy. A passing Verify command proves that the configured check passed. It does not prove that the implementation is correct.

Refs: REQ-GOV-016

#### Scenario: SCN-GOV-019-1 Measured caveats
- **WHEN** the test reads the answer about the figures under `## Questions`
- **THEN** it holds `public projects`, `self-reported`, `independent benchmark`, `token`, `cost`, and `accuracy`

#### Scenario: SCN-GOV-019-2 Verify caveat
- **WHEN** the test reads `README.md`
- **THEN** one line holds `Verify`, `configured check passed`, and `does not prove`
