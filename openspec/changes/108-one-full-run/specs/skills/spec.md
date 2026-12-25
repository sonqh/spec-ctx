# skills delta

## ADDED Requirements

### Requirement: REQ-SKL-016 One full test run
`specctx-run` SHALL say that a Verify runs the tests of its task, and never the full tests of the project. It SHALL put the one full run at the `gate` action, after the last task and the review. An archive step of the project can hold that run instead. When a test fails there, the agent SHALL reopen the task that caused it.

Refs: ADR-016, REQ-SKL-012, REQ-GOV-009

#### Scenario: SCN-SKL-016-1 The plan
- **WHEN** the test reads the `tasks.md` bullet of the skill
- **THEN** it says that a Verify never runs the full tests, and it puts no full run and no changelog into a group

#### Scenario: SCN-SKL-016-2 The gate
- **WHEN** the test reads the `gate` bullet of the skill
- **THEN** it has the one full run after the gate passes, the exception for an archive step, and `task reopen` for a failure

## MODIFIED Requirements

### Requirement: REQ-SKL-012 Divide the plan
The planning part of `specctx-run` SHALL say to run `specctx lanes` before the proposal and after `tasks.md`. It SHALL ask what must finish first, which groups are independent, who owns a shared file, and whether one group is enough. The answers go into `## Lanes` of `design.md`. The docs go into one last group. With a chain over two thirds, the agent splits again or writes why. It SHALL show the lanes with the plan question.

Refs: ADR-016, REQ-LOOP-037

#### Scenario: SCN-SKL-012-1 The planning part
- **WHEN** the test reads the skill
- **THEN** it names `specctx lanes` before the proposal, and again after `tasks.md` and after each new split. It has the four questions and two thirds. The last group holds the docs. The `ask` bullet shows the lanes with the plan question. The skill stays under 60 lines

#### Scenario: SCN-SKL-012-2 The template
- **WHEN** the test reads `design.md` of the templates
- **THEN** it has the section `## Lanes` with the four questions
