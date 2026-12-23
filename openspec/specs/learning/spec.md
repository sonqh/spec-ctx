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
`next` SHALL return `skill`, `human: false`, for the first name with no record. `plan` comes when `next` would ask the plan question, before REQ-LOOP-009 and REQ-LOOP-015. `review` comes when no task is open and none needs a repair, before the stale reverify and the gate. A record counts when it is newer than the newest rejection of that stage. After a rejection the reason SHALL start with its answer. An open question or an empty list changes nothing.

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
- **WHEN** `next` returns `skill` or `learn`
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

### Requirement: REQ-LEARN-004 Note of a correction
`specctx learn note "<text>"` SHALL write one file under `.ctx/lessons/`, with `at`, `change`, `kind`, and `text`. It works at each step, also with no active change. The file name SHALL hold the key of the note, 6 hex digits, so two branches never write one file. An empty text SHALL exit 2. A note SHALL not change what `next` returns, except the learn step of REQ-LEARN-006.

Refs: ADR-017, REQ-HND-002

#### Scenario: SCN-LEARN-004-1 At each step
- **WHEN** `learn note` runs with a current task, and again with no active change
- **THEN** each run writes one file, and `next` returns the same decision as before

#### Scenario: SCN-LEARN-004-2 After the approval
- **WHEN** the owner approved the archive and then `learn note` runs
- **THEN** `next` still returns `archive` with `human: false`

### Requirement: REQ-LEARN-005 Experiences
`specctx learn` SHALL print the experiences of the change, then the 40 newest older ones, newest first. Each line holds the task or change and the reason. An experience is a reopen, an attempt cap, a rejected plan or archive, or a note. A reopen for stale evidence is none. Older lines also show each `test` and `propose` answer. The last lines SHALL show the three answers. A damaged file SHALL give one stderr line. `--json` prints two lists, `now` and `before`.

Refs: ADR-017, REQ-TASK-005

#### Scenario: SCN-LEARN-005-1 Four kinds
- **WHEN** the change has a reopen with the reason "wrong path", a cap question, a rejected plan, and a note, and 50 older reopens exist
- **THEN** the first list has the four, and the second has 40

#### Scenario: SCN-LEARN-005-2 Stale evidence
- **WHEN** the only reopens have the reasons "stale-evidence 001/1.1" and "stale evidence: README.md"
- **THEN** the change has no experience

#### Scenario: SCN-LEARN-005-3 A note that no change saw
- **WHEN** a note came after the learn answer of change 001, and change 002 is active
- **THEN** the first list of 002 holds the note

### Requirement: REQ-LEARN-006 Learn step
Take a change with no open task, a record for each review skill, an experience, and no answer. `next` SHALL return `learn`, `human: false`, with the command `specctx learn --change <c>`. It comes before the reverify and the gate. It SHALL come again after a rejected archive. It SHALL never come after an approved archive. With no experience, `next` stays as before.

Refs: ADR-017, REQ-LEARN-002, REQ-LEARN-005

#### Scenario: SCN-LEARN-006-1 Once
- **WHEN** a task of the change has a reopen with the reason "wrong path", and no task is open
- **THEN** `next` returns `learn` with `state: learn_due`. After `learn none "one time slip"` it returns `gate`

#### Scenario: SCN-LEARN-006-2 A rejected archive
- **WHEN** the owner rejects the archive with "the docs are wrong"
- **THEN** `next` returns `learn` again. The reason starts with the rejection, and says to repair it first

#### Scenario: SCN-LEARN-006-3 A note after the approval
- **WHEN** the owner approved the archive and then a note came
- **THEN** `next` returns `archive`, and the note waits for the next change

### Requirement: REQ-LEARN-007 Answers
`learn none "<why>"`, `learn test <file> "<fault>" --run "<command>"`, and `learn propose "<fix>"` SHALL each write one file under `.ctx/lessons/` that closes the learn step. The file SHALL list the keys of the notes that the step showed, so no other change asks for them. Each takes `--change`, and SHALL exit 1 and write nothing when `next` does not return `learn` for the change. An empty text SHALL exit 2. `propose` SHALL print the key of the proposal.

Refs: ADR-017, REQ-LEARN-006

#### Scenario: SCN-LEARN-007-1 None
- **WHEN** `next` asks for `learn` and `learn none "no fault came back"` runs
- **THEN** it exits 0, and `next` goes on

#### Scenario: SCN-LEARN-007-2 Not asked
- **WHEN** a task is open and `learn propose "x"` runs
- **THEN** it exits 1, writes nothing, and names `next`

#### Scenario: SCN-LEARN-007-3 Two branches
- **WHEN** two branches each answer with `propose` for their own change, and one merges the other
- **THEN** git reports no conflict, and both proposals are open

### Requirement: REQ-LEARN-008 A test as the lesson
`learn test` SHALL run the command of `--run` once, with the timeout of `[verify]`, and write the lesson only on exit 0. The file SHALL match `[scan] tests`, the command SHALL name it, and neither `HEAD` nor the evidence of a task SHALL hold it. Else it SHALL exit 1 and run nothing. With `[loop] archive = "auto"`, or with no git, it SHALL exit 1.

Refs: ADR-017, REQ-LEARN-007

#### Scenario: SCN-LEARN-008-1 A new test
- **WHEN** `tests/slip.test.ts` is new and `learn test tests/slip.test.ts "wrong path" --run "bun test tests/slip.test.ts"` passes
- **THEN** the lesson holds the file and the command

#### Scenario: SCN-LEARN-008-2 Refused before the run
- **WHEN** `HEAD` or the evidence of a task holds the file, or it is `src/a.ts`, or the command does not name it, or `archive` is `auto`
- **THEN** it exits 1, the command does not run, and the message names the reason

#### Scenario: SCN-LEARN-008-3 A test that fails
- **WHEN** the command exits 1
- **THEN** `learn test` exits 1, prints the last lines, and writes no lesson

### Requirement: REQ-LEARN-009 Lessons in the archive question
When `handoff ask --change <c>` stores an archive question, it SHALL add each `test` and `propose` of the change to the text, with ` | ` before each one. The forms are `learned: test <file> (<fault>)` and `learned: propose <key> "<fix>"`. A change with none SHALL keep the text as given. The command that `next` prints does not change.

Refs: ADR-017, REQ-LOOP-007

#### Scenario: SCN-LEARN-009-1 Two lessons
- **WHEN** the change has one `test` and one `propose`, and the printed archive command runs
- **THEN** the question has the asked text and two `learned:` parts, and `next` shows them as the reason

#### Scenario: SCN-LEARN-009-3 After a rejection
- **WHEN** the change has a `propose`, the owner rejects the archive, and the next answer is `none`
- **THEN** the new question still names the proposal

#### Scenario: SCN-LEARN-009-2 None
- **WHEN** the only answer is `none`, or the question has the stage `plan`
- **THEN** the text of the question stays as given

### Requirement: REQ-LEARN-010 Life of a proposal
A proposal SHALL be open until a change folder has a name that ends with `-<key>`, or a file of `specctx learn drop <key> "<why>"` exists here. Each folder counts, active or archived, in this worktree, in each other worktree, and on each unmerged branch. `learn drop` with an unknown key SHALL exit 2. A place that git cannot read SHALL give one stderr line.

Refs: ADR-016, ADR-017, REQ-CLI-019

#### Scenario: SCN-LEARN-010-1 Started elsewhere
- **WHEN** another worktree has the empty folder `097-fix-paths-a1b2c3`, not committed
- **THEN** the proposal a1b2c3 is not open here

#### Scenario: SCN-LEARN-010-2 A rejected plan
- **WHEN** the owner rejects the plan of that change, and later says that they do not want it. The agent runs `learn drop a1b2c3 "<why>"` and removes the folder
- **THEN** the proposal does not come back

#### Scenario: SCN-LEARN-010-3 Drop
- **WHEN** `learn drop a1b2c3 "not worth it"` runs
- **THEN** the proposal is not open, and its file stays

### Requirement: REQ-LEARN-011 A proposal starts a change
With no active change, no `--change`, and an open proposal of an archived change, `next` SHALL return `plan` with `state: proposal_open`, `human: false`, and the command `specctx new change <name>-<key>`. The oldest goes first. The reason holds its change and the fix, and puts a request of the user first. A change in another worktree SHALL keep the reason of REQ-LOOP-034. With `[loop] archive = "auto"`, `human` SHALL be true.

Refs: ADR-017, REQ-LEARN-010, REQ-LOOP-009, REQ-LOOP-034

#### Scenario: SCN-LEARN-011-1 The next change
- **WHEN** change 001 is archived with two open proposals, and no change is active
- **THEN** `next` returns `plan` with the older one. After its folder exists, `next` plans that change and stops at the plan question

#### Scenario: SCN-LEARN-011-2 No loop alone
- **WHEN** `archive` is `auto` and a proposal is open
- **THEN** `next` returns `plan` with `human: true`

#### Scenario: SCN-LEARN-011-3 Other work first
- **WHEN** a proposal is open and another worktree has the active change 003-x, or `next --change new-name` runs
- **THEN** `next` returns `state: no_change` as before

### Requirement: REQ-LEARN-012 Records in the commits
With `[loop] commit = "task"`, a task commit SHALL also take each changed file under `.ctx/lessons/` and `.ctx/questions/`, so they reach the merge of a lane. `commit plan` SHALL take the changed files under `.ctx/ran/` and `.ctx/lessons/`. A task commit and `commit archive` SHALL take the file of each `test` lesson of the change.

Refs: ADR-012, REQ-LOOP-020, REQ-TASK-013

#### Scenario: SCN-LEARN-012-1 A note from a lane
- **WHEN** an agent notes a correction in a lane worktree, closes its task, and the main worktree merges the branch
- **THEN** the experiences in the main worktree hold the note, and git has no untracked file under `.ctx/` in the lane worktree

#### Scenario: SCN-LEARN-012-2 The plan commit
- **WHEN** a plan skill has its record and `commit plan` runs after the approval
- **THEN** `HEAD` holds the record, and no `left out:` line names it

#### Scenario: SCN-LEARN-012-3 The new test
- **WHEN** the change has a `test` lesson and `commit archive` runs
- **THEN** `HEAD` holds the test file

#### Scenario: SCN-LEARN-012-4 A task after a rejected archive
- **WHEN** a `test` lesson waits for its commit, and a task of the change closes
- **THEN** `HEAD` holds the test file, and no warning names it
