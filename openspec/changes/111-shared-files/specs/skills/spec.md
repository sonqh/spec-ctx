## MODIFIED Requirements

### Requirement: REQ-SKL-012 Divide the plan
`specctx-run` SHALL say to run `specctx lanes` before the proposal and after `tasks.md`. It SHALL ask what must finish first, which groups are independent, who owns a shared file, and whether one group is enough. The answers go into `## Lanes` of `design.md`. The docs go into one last group. A task with a file of another change goes into a later group. With a chain over two thirds, the agent splits again or writes why. It SHALL show the lanes with the plan question.

Refs: ADR-016, REQ-LOOP-037

#### Scenario: SCN-SKL-012-1 The planning part
- **WHEN** the test reads the skill
- **THEN** it names `specctx lanes` before the proposal, and again after `tasks.md` and after each new split. It has the four questions and two thirds. The last group holds the docs. The `ask` bullet shows the lanes with the plan question. The skill stays under 60 lines

#### Scenario: SCN-SKL-012-2 The template
- **WHEN** the test reads `design.md` of the templates
- **THEN** it has the section `## Lanes` with the four questions

#### Scenario: SCN-SKL-012-3 A file of another change
- **WHEN** the test reads the `tasks.md` part of the skill
- **THEN** it says to move a task that `lanes` lists with another change into a later group with `After:`. It says to write the name of a file that no task changes without a code span
