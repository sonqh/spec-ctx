## ADDED Requirements

### Requirement: REQ-HND-009 A question on a task
`handoff ask --task <id> "<text>"` SHALL store that task as the `task` of the question, so an agent asks before it starts the task. An unknown, closed, or archived task, and `--task` with `--change`, SHALL exit 2 and write no question.

Refs: REQ-HND-002, REQ-LOOP-041

#### Scenario: SCN-HND-009-1 Ask about a later task
- **WHEN** the current task is 001/1.1 and `handoff ask --task 001/2.1 "Red or blue?"` runs
- **THEN** the question has `task: 001/2.1` and no `stage`, and `next` still returns `work` for 1.1

#### Scenario: SCN-HND-009-2 A bad task
- **WHEN** the task is unknown or closed, or `--change` is there too
- **THEN** it exits 2, and no question file exists
