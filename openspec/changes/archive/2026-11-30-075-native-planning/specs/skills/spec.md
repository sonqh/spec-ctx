## ADDED Requirements

### Requirement: REQ-SKL-008 Native planning steps
The `plan` bullet and a `Planning artifacts` section of `specctx-run` SHALL give the planning steps and the section skeleton of `proposal.md`, `specs/<capability>/spec.md`, `design.md`, and `tasks.md`. They SHALL name no `openspec` command, so planning needs no OpenSpec CLI.

Refs: REQ-SKL-003, REQ-SKL-005, REQ-LOOP-024

#### Scenario: SCN-SKL-008-1 Plan text
- **WHEN** a test reads the `plan` bullet and the `Planning artifacts` section of `skills/specctx-run/SKILL.md`
- **THEN** they name `new change`, `specctx context`, `proposal.md`, `specs/<capability>/spec.md`, `design.md`, and `tasks.md`, and name no `openspec` command

#### Scenario: SCN-SKL-008-2 Copies
- **WHEN** a test reads `.claude/skills/specctx-run/SKILL.md` and `.agents/skills/specctx-run/SKILL.md`
- **THEN** both equal `skills/specctx-run/SKILL.md`

## MODIFIED Requirements

### Requirement: REQ-SKL-005 Overrides and the stale route
`specctx-run` SHALL say that it overrides the upstream `openspec-propose` skill. Its `plan` bullet holds the planning steps. It reads specs with `specctx bundle` or `specctx query` instead of `openspec show`, and it never runs the closing `/opsx:apply`. The `gate` bullet SHALL route a stale-evidence finding to step 1, where `next` returns `repair`. The packaged copy of the skill SHALL equal `skills/specctx-run/SKILL.md`.

Refs: REQ-SKL-001, REQ-SKL-002, REQ-SKL-003, REQ-LOOP-008

#### Scenario: SCN-SKL-005-1 Overrides
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it names `overrides`, `openspec-propose`, `openspec show`, `specctx bundle`, and `/opsx:apply`

#### Scenario: SCN-SKL-005-2 Stale route
- **WHEN** the test reads the `gate` bullet of `skills/specctx-run/SKILL.md`
- **THEN** it names `stale-evidence`, `step 1`, and `repair`

#### Scenario: SCN-SKL-005-3 Packaged copy
- **WHEN** the test decodes `skills/specctx-run/SKILL.md` from the packaged assets
- **THEN** the bytes equal the file under `skills/`
