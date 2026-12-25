# skills delta

## ADDED Requirements

### Requirement: REQ-SKL-016 One full test run
`specctx-run` SHALL say that a Verify runs the tests of its task, and never the full tests of the project. With `state: gate_due`, it SHALL run the full tests once, and then `gate --strict`. So `next` still asks for the gate when that run did not end. With `[loop] archive = "auto"`, an archive step of the project can hold that run instead. When a test fails there, the agent SHALL reopen the task that caused it.

Refs: ADR-016, REQ-SKL-012, REQ-GOV-009

#### Scenario: SCN-SKL-016-1 The plan
- **WHEN** the test reads the `tasks.md` bullet of the skill
- **THEN** it says that a Verify never runs the full tests, and it puts only the docs into the last group

#### Scenario: SCN-SKL-016-2 The gate
- **WHEN** the test reads the `gate` bullet of the skill
- **THEN** it has the one full run before `gate --strict`, the exception for an archive step with `auto`, and `task reopen` for a failure

## MODIFIED Requirements

### Requirement: REQ-SKL-003 Plan and archive steps
`specctx-run` SHALL take the change name of `plan` from the request in kebab case and read requirements with `specctx bundle` or `specctx query`, never `openspec show`. The plan stop SHALL run the command that `next` prints. `archive` SHALL run the steps of `operations.archive.guidance`, then the `command` field, then the post-archive checks. A step that names a later moment SHALL wait for it. The skill SHALL name no OpenSpec command.

Refs: REQ-SKL-001, REQ-LOOP-005, REQ-LOOP-009

#### Scenario: SCN-SKL-003-1 Plan steps
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it names `kebab case`, `specctx bundle`, `specctx query`, `openspec show`, and `specctx next --json` in the `plan` bullet, and it does not name `plan ready for`

#### Scenario: SCN-SKL-003-2 Archive steps
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it names `operations.archive.guidance`, the `command` field, and `specctx archive`, and it says that a step with a later moment waits. It does not name `openspec-archive-change` or `fission-ai`

### Requirement: REQ-SKL-012 Divide the plan
The planning part of `specctx-run` SHALL say to run `specctx lanes` before the proposal and after `tasks.md`. It SHALL ask what must finish first, which groups are independent, who owns a shared file, and whether one group is enough. The answers go into `## Lanes` of `design.md`. The docs go into one last group. With a chain over two thirds, the agent splits again or writes why. It SHALL show the lanes with the plan question.

Refs: ADR-016, REQ-LOOP-037

#### Scenario: SCN-SKL-012-1 The planning part
- **WHEN** the test reads the skill
- **THEN** it names `specctx lanes` before the proposal, and again after `tasks.md` and after each new split. It has the four questions and two thirds. The last group holds the docs. The `ask` bullet shows the lanes with the plan question. The skill stays under 60 lines

#### Scenario: SCN-SKL-012-2 The template
- **WHEN** the test reads `design.md` of the templates
- **THEN** it has the section `## Lanes` with the four questions
