# learning Specification

## Purpose

Name the skill for each moment of a change, and turn the experience of a change into a test or a new change.

## Requirements

### Requirement: REQ-LEARN-001 Skills of a project
`[skills]` in `spec-ctx.toml` SHALL hold two lists, `plan` and `review`. Both are empty by default. A name is a skill, an agent type, or the path of a `SKILL.md`. It holds only letters, digits, and `. _ : / -`, so a printed command needs no quotes. Another key, another character, or a name that occurs twice in one list SHALL exit 2. `init` SHALL write the section as comments with an example.

Refs: ADR-017, REQ-DIST-002

#### Scenario: SCN-LEARN-001-1 Both lists
- **WHEN** the file has `plan = ["product-manager", "docs/skills/x/SKILL.md"]` and `review = ["engineering:code-review"]`
- **THEN** the config holds the three names in order

#### Scenario: SCN-LEARN-001-2 A bad section
- **WHEN** a name holds a space or a quote, a list names one skill twice, or the section has the key `gate`
- **THEN** each command exits 2 and names the key

#### Scenario: SCN-LEARN-001-3 Init
- **WHEN** `init` writes the file
- **THEN** the section and its example are comments, and the config has two empty lists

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

### Requirement: REQ-LEARN-003 Record of a skill
`specctx ran <name> "<result>"` SHALL write one file under `.ctx/ran/<change key>/`, with `at`, `change`, `moment`, `name`, and `result`. It SHALL ask the decision of `next` for the change, and exit 1 and write nothing when that is not `skill` with this name. An empty result SHALL exit 2. `--change` picks the change. Two calls never write one file.

Refs: ADR-017, REQ-LEARN-002

#### Scenario: SCN-LEARN-003-1 Record
- **WHEN** `next` asks for `architect` and `ran architect "2 faults, both fixed"` runs
- **THEN** it exits 0, and the file holds the moment, the name, and the result

#### Scenario: SCN-LEARN-003-2 Not asked
- **WHEN** a task is open, a task has no citation, or `next` asks for another name
- **THEN** it exits 1, writes nothing, and names `next`

#### Scenario: SCN-LEARN-003-3 Two active changes
- **WHEN** 001 and 002 are active, `next --change 002` asks for a skill, and the printed command runs
- **THEN** the record is for 002, and `next --change 002` goes on

#### Scenario: SCN-LEARN-003-4 A number used again
- **WHEN** 003-old has a record, its folder is gone, and 003-new takes the number
- **THEN** `next` asks for each plan skill of 003-new

### Requirement: REQ-LEARN-013 Skill records in the commits
With `[loop] commit = "task"`, a task commit SHALL also take each changed file under `.ctx/questions/`, so a question of a lane reaches the merge. `commit plan` SHALL take the changed files under `.ctx/ran/`.

Refs: ADR-012, REQ-LOOP-020, REQ-TASK-013

#### Scenario: SCN-LEARN-013-1 A question from a lane
- **WHEN** an agent asks a question in a lane worktree, the question gets its answer, and the task closes
- **THEN** `HEAD` holds the question file, and git has no untracked file under `.ctx/`

#### Scenario: SCN-LEARN-013-2 The plan commit
- **WHEN** a plan skill has its record and `commit plan` runs after the approval
- **THEN** `HEAD` holds the record, and no `left out:` line names it
