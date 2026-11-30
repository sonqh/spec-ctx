## RENAMED Requirements

- FROM: `### Requirement: REQ-ADOPT-009 Paths on upstream OpenSpec`
- TO: `### Requirement: REQ-ADOPT-009 Paths without the OpenSpec CLI`

## MODIFIED Requirements

### Requirement: REQ-ADOPT-006 Two documented paths
The README SHALL show a fresh path (`specctx init --all`, then `specctx new change`) and an existing path (`init --all`, `adopt`, `context <task>`, then `baseline write` as the gate step). The existing path section SHALL say that legacy tasks stay in the baseline until an agent adds `[REQ-...]` citations and a Verify code span. `baseline prune` then drops them. Each path SHALL have an end to end test in CI that starts from a fixture and ends with `specctx gate --strict` exit 0.

#### Scenario: SCN-ADOPT-006-1 Existing path end to end
- **WHEN** `tests/paths/existing.sh` runs on the no-ID fixture
- **THEN** it ends with `gate --strict` exit 0

#### Scenario: SCN-ADOPT-006-2 Fresh path end to end
- **WHEN** `tests/paths/fresh.sh` runs on an empty dir
- **THEN** it ends with `gate --strict` exit 0

### Requirement: REQ-ADOPT-009 Paths without the OpenSpec CLI
The path tests SHALL start no OpenSpec process and need no network for OpenSpec. `tests/paths/fresh.sh` SHALL create its change with `specctx new change`, write the artifacts from the templates of the schema bundle, and close the tasks with `task done`. It SHALL end with `gate --strict` exit 0 and no edit of `spec-ctx.toml` after `init --all`. `docs/getting-started.md` SHALL show that path, and the README SHALL link it.

Refs: ADR-006, ADR-011, REQ-ADOPT-006, REQ-SCH-003

#### Scenario: SCN-ADOPT-009-1 Fresh path with a change
- **WHEN** `tests/paths/fresh.sh` runs on an empty dir
- **THEN** it creates `add-greeting` from the templates, both tasks close with evidence, `check --strict` and `gate --strict` exit 0, and `spec-ctx.toml` has the bytes that `init --all` wrote

#### Scenario: SCN-ADOPT-009-2 Existing path on upstream
- **WHEN** `tests/paths/existing.sh` runs on the no-ID fixture
- **THEN** it runs no `npx` and ends with `gate --strict` exit 0

#### Scenario: SCN-ADOPT-009-3 Guide
- **WHEN** a reader opens `docs/getting-started.md`
- **THEN** it shows `spec-ctx@latest init --all` and `new change`, says that a retitle needs a RENAMED block that `specctx check` prints, and names no OpenSpec command, no fork, and no tarball. The README links it
