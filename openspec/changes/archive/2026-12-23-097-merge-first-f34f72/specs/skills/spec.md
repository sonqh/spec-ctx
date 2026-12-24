## MODIFIED Requirements

### Requirement: REQ-SKL-010 Lanes in the loop
The `start` bullet of `specctx-run` SHALL say to run `next` again when `task start` exits 1, and that only a human uses `--here`. The `stop` bullet SHALL say that `lanes_busy` and `merge_first` are no failure, to show the reason, and to run `next` again only when the user says so. The `tasks.md` part SHALL show the line `After: 1` with group numbers only.

Refs: REQ-LOOP-033, REQ-LOOP-034, REQ-SKL-005

#### Scenario: SCN-SKL-010-1 The three places
- **WHEN** the test reads the skill
- **THEN** the `start` bullet names `next` and `--here`, the `stop` bullet names `lanes_busy`, and the `tasks.md` part shows `After: 1`

#### Scenario: SCN-SKL-010-2 Merge first
- **WHEN** the test reads the `stop` bullet
- **THEN** it names `merge_first`, and says that the agent never runs `next` again by itself after a stop
