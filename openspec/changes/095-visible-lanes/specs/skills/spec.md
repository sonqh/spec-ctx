## ADDED Requirements

### Requirement: REQ-SKL-009 One rule from rework
The `archive` bullet of `specctx-run` SHALL ask for `stats --change <c>` before the archive question. When a planning rule can prevent a listed reason, the agent adds the text of one rule to that question, else nothing. After the approval, it writes the rule under `rules` in `openspec/config.yaml` before `commit archive`. The skill SHALL say that a rule never removes a stop or weakens a Verify, and that a new rule replaces a similar one.

Refs: ADR-016, REQ-STAT-021, REQ-SKL-005

#### Scenario: SCN-SKL-009-1 The step
- **WHEN** the test reads the `archive` bullet
- **THEN** it names `stats --change`, one rule, the question, `openspec/config.yaml`, and both limits

#### Scenario: SCN-SKL-009-2 The first rule
- **WHEN** the test reads `rules.tasks` in the `openspec/config.yaml` of this repository
- **THEN** one rule asks for a Verify that runs a test of each cited requirement

### Requirement: REQ-SKL-010 Lanes in the loop
The `start` bullet of `specctx-run` SHALL say to run `next` again when `task start` exits 1, and that only a human uses `--here`. The `stop` bullet SHALL say that `lanes_busy` is no failure, and to show the reason to the user. The `tasks.md` part SHALL show the line `After: 1` with group numbers only.

Refs: REQ-LOOP-033, REQ-LOOP-034, REQ-SKL-005

#### Scenario: SCN-SKL-010-1 The three places
- **WHEN** the test reads the skill
- **THEN** the `start` bullet names `next` and `--here`, the `stop` bullet names `lanes_busy`, and the `tasks.md` part shows `After: 1`
