## MODIFIED Requirements

### Requirement: REQ-LEARN-002 Skill step
`next` SHALL return `skill`, `human: false`, for the first name with no record. `plan` comes when `next` would ask a plan question (REQ-LOOP-009, REQ-LOOP-015, REQ-LOOP-042). `review` comes when no task is open and none needs a repair, before the stale reverify and the gate. A record counts when it is newer than the newest rejection of that stage. After a rejection the reason SHALL start with its answer. An open question or an empty list changes nothing.

Refs: ADR-017, REQ-LOOP-009, REQ-LOOP-015

#### Scenario: SCN-LEARN-002-1 The plan moment
- **WHEN** `plan` names two skills and the planning of 001-a is complete
- **THEN** `next` returns `skill` with `state: skill_plan` and the command `specctx ran <name> "<result>" --change 001-a` for the first. After each record it goes on, and then it returns `plan_stop`

#### Scenario: SCN-LEARN-002-2 The review moment
- **WHEN** `review` names one skill, and the last task closes
- **THEN** `next` returns `skill` with `state: skill_review`, before `evidence_stale` and before `gate_due`. A lane that is open anywhere gives `start` or `lanes_busy` first

#### Scenario: SCN-LEARN-002-3 A repair after the review
- **WHEN** the review has its record, and then a task opens again and closes
- **THEN** `next` does not ask for the skill again

#### Scenario: SCN-LEARN-002-4 A rejection
- **WHEN** the owner rejects the plan with "split lane 2"
- **THEN** `next` returns `skill` with `human: false` for each name again. The reason starts with the rejection and its answer, and says to change the plan first

#### Scenario: SCN-LEARN-002-5 No list
- **WHEN** both lists are empty, or an open question blocks the change, or the owner approved the plan before the project had the section
- **THEN** `next` never returns `skill_plan`

#### Scenario: SCN-LEARN-002-6 An older skill file
- **WHEN** `next` returns `skill`
- **THEN** the reason ends with `Unknown action? Run <run> init --skills --force, then <run> next.` An older skill prints this reason and stops

## ADDED Requirements

### Requirement: REQ-LEARN-013 Skill records in the commits
With `[loop] commit = "task"`, a task commit SHALL also take each changed file under `.ctx/questions/`, so a question of a lane reaches the merge. `commit plan` SHALL take the changed files under `.ctx/ran/`.

Refs: ADR-012, REQ-LOOP-020, REQ-TASK-013

#### Scenario: SCN-LEARN-013-1 A question from a lane
- **WHEN** an agent asks a question in a lane worktree, the question gets its answer, and the task closes
- **THEN** `HEAD` holds the question file, and git has no untracked file under `.ctx/`

#### Scenario: SCN-LEARN-013-2 The plan commit
- **WHEN** a plan skill has its record and `commit plan` runs after the approval
- **THEN** `HEAD` holds the record, and no `left out:` line names it

## REMOVED Requirements

### Requirement: REQ-LEARN-004 Note of a correction
**Reason**: Five changes after 096 gave no test and no proposal, so the stop rule of ADR-017 removes the learn step.
**Migration**: None. No release has the command `learn`. The review skills in `next` stay.

### Requirement: REQ-LEARN-005 Experiences
**Reason**: Five changes after 096 gave no test and no proposal, so the stop rule of ADR-017 removes the learn step.
**Migration**: None. No release has the command `learn`. The review skills in `next` stay.

### Requirement: REQ-LEARN-006 Learn step
**Reason**: Five changes after 096 gave no test and no proposal, so the stop rule of ADR-017 removes the learn step.
**Migration**: None. No release has the command `learn`. The review skills in `next` stay.

### Requirement: REQ-LEARN-007 Answers
**Reason**: Five changes after 096 gave no test and no proposal, so the stop rule of ADR-017 removes the learn step.
**Migration**: None. No release has the command `learn`. The review skills in `next` stay.

### Requirement: REQ-LEARN-008 A test as the lesson
**Reason**: Five changes after 096 gave no test and no proposal, so the stop rule of ADR-017 removes the learn step.
**Migration**: None. No release has the command `learn`. The review skills in `next` stay.

### Requirement: REQ-LEARN-009 Lessons in the archive question
**Reason**: Five changes after 096 gave no test and no proposal, so the stop rule of ADR-017 removes the learn step.
**Migration**: None. No release has the command `learn`. The review skills in `next` stay.

### Requirement: REQ-LEARN-010 Life of a proposal
**Reason**: Five changes after 096 gave no test and no proposal, so the stop rule of ADR-017 removes the learn step.
**Migration**: None. No release has the command `learn`. The review skills in `next` stay.

### Requirement: REQ-LEARN-011 A proposal starts a change
**Reason**: Five changes after 096 gave no test and no proposal, so the stop rule of ADR-017 removes the learn step.
**Migration**: None. No release has the command `learn`. The review skills in `next` stay.

### Requirement: REQ-LEARN-012 Records in the commits
**Reason**: Five changes after 096 gave no test and no proposal, so the stop rule of ADR-017 removes the learn step.
**Migration**: REQ-LEARN-013 keeps the part on the questions and the skill records.
