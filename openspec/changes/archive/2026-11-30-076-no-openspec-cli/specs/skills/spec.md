## MODIFIED Requirements

### Requirement: REQ-SKL-003 Plan and archive steps
`specctx-run` SHALL take the change name of `plan` from the request in kebab case and read requirements with `specctx bundle` or `specctx query`, never `openspec show`. The plan stop SHALL run the command that `next` prints. `archive` SHALL run the steps of `operations.archive.guidance`, then the `command` field, then the post-archive checks. The skill SHALL name no OpenSpec command.

Refs: REQ-SKL-001, REQ-LOOP-005, REQ-LOOP-009

#### Scenario: SCN-SKL-003-1 Plan steps
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it names `kebab case`, `specctx bundle`, `specctx query`, `openspec show`, and `specctx next --json` in the `plan` bullet, and it does not name `plan ready for`

#### Scenario: SCN-SKL-003-2 Archive steps
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it names `operations.archive.guidance`, the `command` field, and `specctx archive`, and it does not name `openspec-archive-change` or `fission-ai`
