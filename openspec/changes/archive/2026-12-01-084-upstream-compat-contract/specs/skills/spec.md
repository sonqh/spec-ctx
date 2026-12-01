## MODIFIED Requirements

### Requirement: REQ-SKL-008 Native planning steps
The `plan` bullet and a `Planning artifacts` section of `specctx-run` SHALL give the planning steps and the section skeleton of `proposal.md`, `specs/<capability>/spec.md`, `design.md`, and `tasks.md`. They SHALL name no `openspec` command. The steps use `specctx` commands only.

Refs: REQ-SKL-003, REQ-SKL-005, REQ-LOOP-024

#### Scenario: SCN-SKL-008-1 Plan text
- **WHEN** a test reads the `plan` bullet and the `Planning artifacts` section of `skills/specctx-run/SKILL.md`
- **THEN** they name `new change`, `specctx context`, `proposal.md`, `specs/<capability>/spec.md`, `design.md`, and `tasks.md`, and name no `openspec` command

#### Scenario: SCN-SKL-008-2 Copies
- **WHEN** a test reads `.claude/skills/specctx-run/SKILL.md` and `.agents/skills/specctx-run/SKILL.md`
- **THEN** both equal `skills/specctx-run/SKILL.md`
