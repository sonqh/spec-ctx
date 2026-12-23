## ADDED Requirements

### Requirement: REQ-SKL-009 One fix for a fault that returns
The `archive` bullet of `specctx-run` SHALL ask for `stats --change <c>` before the archive question. For a fault that came twice, the agent adds one fix to that question, else nothing. It takes the first that works: a structure or a type, a `check` rule or a linter, a test, a planning rule. After the approval, a planning rule goes into `rules` of `openspec/config.yaml` before `commit archive`. Any other fix is a new change with its own plan stop.

Refs: ADR-016, REQ-STAT-021, REQ-SKL-005

#### Scenario: SCN-SKL-009-1 The step
- **WHEN** the test reads the `archive` bullet
- **THEN** it names `stats --change`, the four kinds of a fix in this order, the question, and `openspec/config.yaml`

#### Scenario: SCN-SKL-009-2 The limits
- **WHEN** the test reads the `archive` bullet
- **THEN** it says that a fix never removes a stop or weakens a Verify, and that a rule goes away when a check replaces it

### Requirement: REQ-SKL-010 Lanes in the loop
The `start` bullet of `specctx-run` SHALL say to run `next` again when `task start` exits 1, and that only a human uses `--here`. The `stop` bullet SHALL say that `lanes_busy` is no failure, and to show the reason to the user. The `tasks.md` part SHALL show the line `After: 1` with group numbers only.

Refs: REQ-LOOP-033, REQ-LOOP-034, REQ-SKL-005

#### Scenario: SCN-SKL-010-1 The three places
- **WHEN** the test reads the skill
- **THEN** the `start` bullet names `next` and `--here`, the `stop` bullet names `lanes_busy`, and the `tasks.md` part shows `After: 1`
