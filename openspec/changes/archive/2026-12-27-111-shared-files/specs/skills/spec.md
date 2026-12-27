## MODIFIED Requirements

### Requirement: REQ-SKL-010 Lanes in the loop
The `start` bullet of `specctx-run` SHALL say to run `next` again when `task start` exits 1, and that only a human uses `--here`. The `stop` bullet SHALL say that `lanes_busy` and `merge_first` are no failure, to show the reason, and to run `next` again only when the user says so. The `tasks.md` part SHALL show the line `After: 1` with group numbers only. It names a lane of another change only for a file that both change.

Refs: REQ-LOOP-033, REQ-LOOP-034, REQ-SKL-005

#### Scenario: SCN-SKL-010-1 The three places
- **WHEN** the test reads the skill
- **THEN** the `start` bullet names `next` and `--here`, the `stop` bullet names `lanes_busy`, and the `tasks.md` part shows `After: 1`

#### Scenario: SCN-SKL-010-2 Merge first
- **WHEN** the test reads the `stop` bullet
- **THEN** it names `merge_first`, and says that the agent never runs `next` again by itself after a stop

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
- **THEN** it says to move a task that `lanes` lists with another change into a later group. The `After:` line of that group has the lane of that change and its own earlier groups. The part says to write the name of any other file without a code span. It also says what `with` means in the line of a folder
