# handoff Specification

## Purpose
The file a fresh session reads first. Generated, so it is never stale by omission.

## Requirements

### Requirement: REQ-HND-001 Generated handoff
`specctx handoff write` SHALL write `.ctx/handoff.md`, a local view. Its sections are `change`, `current`, `done` (tasks with evidence since the last handoff), `reopened`, `open_questions`, `resolved`, and `next`. `reopened` SHALL come from the evidence and the local reopen records, and both question lists from the questions. `resolved` SHALL show the last 10 entries and one line `and <n> more under .ctx/`. Two runs without changes SHALL produce the same file.

Refs: ADR-004, ADR-006, ADR-016

#### Scenario: SCN-HND-001-1 Sections present
- **WHEN** `handoff write` runs after two tasks were done
- **THEN** the file has every section and `done` lists both task IDs

#### Scenario: SCN-HND-001-2 Idempotent
- **WHEN** `handoff write` runs twice without changes
- **THEN** the file is byte-identical

#### Scenario: SCN-HND-001-3 Rebuilt in a fresh clone
- **WHEN** a task was reopened with a reason and closed again, its commit is cloned, and `handoff write` runs in the clone, which has no handoff
- **THEN** `reopened` lists the task with its reason, `done` lists the task, and both question lists equal the ones of the first clone

### Requirement: REQ-HND-002 Open questions
Each question SHALL be one file, `.ctx/questions/<n>-<key>.json`. `<key>` SHALL be the first 6 hex digits of the sha256 of `asked_at`, `task`, and `text`. `handoff ask "<text>"` SHALL write an open question with the next `n`, the current task, and the time. `handoff resolve <n> "<answer>"` SHALL add the answer and the time to that file only. A command SHALL migrate an old `handoff.md` before the first question.

Refs: ADR-006, ADR-016, REQ-LOOP-028

#### Scenario: SCN-HND-002-1 Ask and resolve
- **WHEN** `handoff ask "exit 1 or 2?"` then `handoff resolve 1 "exit 2"` run
- **THEN** `open_questions` is empty and `resolved` has the question and the answer

#### Scenario: SCN-HND-002-2 Ask writes the file
- **WHEN** `handoff ask "first?"` runs with current task `002/3.1`
- **THEN** `.ctx/questions/` holds one file whose name starts with `1-`. It holds one object with `n` 1, `task` `002/3.1`, `status` `open`, and an `asked_at` time. No `questions.json` exists, and the output reads `open question 1 added`

#### Scenario: SCN-HND-002-3 Resolve by number
- **WHEN** questions 1 and 2 are open and `handoff resolve 1 "yes"` runs
- **THEN** question 1 is `resolved` with `answer` `yes` and a `resolved_at` time, the file of question 2 keeps its bytes, `handoff.md` lists `Q2` under `open_questions`, and `handoff resolve 1 "again"` exits 2 with `no open question 1`

#### Scenario: SCN-HND-002-4 Migrate once
- **WHEN** the project has no question, and `handoff.md` holds one `open_questions` item and two `resolved` items
- **THEN** `handoff write` writes the three into `questions.json`, prints `migrated 3 question(s) to .ctx/questions.json`, and a second run prints no `migrated` line

#### Scenario: SCN-HND-002-5 Ask before the first write
- **WHEN** the project has no question, `handoff.md` holds three `resolved` items, and `handoff ask "new?"` runs
- **THEN** it prints `migrated 3 question(s) to .ctx/questions.json`, `questions.json` holds the three as `resolved`, `.ctx/questions/` holds `new?` as question 4, and `handoff write` lists the three under `resolved`

#### Scenario: SCN-HND-002-6 Handoff of another branch
- **WHEN** the ignored `handoff.md` on disk lists `Q1` of another branch, this branch has no question, and `handoff write` runs
- **THEN** it migrates nothing, writes no `questions.json`, and `open_questions` is empty

### Requirement: REQ-HND-003 Status reads the handoff
`specctx status` SHALL print the `current` task from `.ctx/current.json` when it names a task, else from the handoff when the file exists. It SHALL print the count of open questions when the handoff exists or a question is open.

Refs: REQ-CLI-001, REQ-HND-002

#### Scenario: SCN-HND-003-1 Status line
- **WHEN** the handoff has one open question and current task `002/3.1`
- **THEN** `status` prints `current: 002/3.1` and `open_questions: 1`

#### Scenario: SCN-HND-003-2 Status after task start
- **WHEN** `task start 002/3.1` ran, and the handoff names no current task or does not exist
- **THEN** `status` prints `current: 002/3.1` in both cases

#### Scenario: SCN-HND-003-3 Fresh clone
- **WHEN** a clone has one open question file and no handoff
- **THEN** `status` prints `open_questions: 1` and no `handoff:` line

### Requirement: REQ-HND-004 Verdict on plan and archive questions
`handoff resolve <n> --approve|--reject "<answer>"` SHALL store `verdict: approved` or `verdict: rejected`. For a question with `stage: plan`, `stage: archive`, or `stage: drift`, a resolve with neither flag, or with both, SHALL exit 2 and print one line that names `--approve` and `--reject`. The question stays open. Questions of other stages SHALL resolve as before and store no verdict.

Refs: REQ-HND-002, REQ-LOOP-007, REQ-LOOP-009, REQ-LOOP-028

#### Scenario: SCN-HND-004-1 Approve and reject
- **WHEN** an open question has `stage: plan`, and `handoff resolve 1 --approve "yes"` runs. Then an open question 2 has `stage: archive`, and `handoff resolve 2 --reject "Not yet, one task is weak"` runs
- **THEN** question 1 stores `verdict: approved`, question 2 stores `verdict: rejected`, and both closed with their answers

#### Scenario: SCN-HND-004-2 A plain resolve exits 2
- **WHEN** an open question has `stage: plan`, `stage: archive`, or `stage: drift`, and `handoff resolve <n> "yes"` runs, or runs with both flags
- **THEN** it exits 2, stderr is one line that names `--approve` and `--reject`, and the question stays open

#### Scenario: SCN-HND-004-3 Other stages unchanged
- **WHEN** an open question has `stage: design`, `stage: reverify`, or no stage, and `handoff resolve <n> "redis"` runs
- **THEN** it exits 0, the question closes, and it stores no `verdict`

### Requirement: REQ-HND-005 Two questions with one number
The next `n` SHALL be one more than the highest `n` in this worktree. When two open questions have one `n`, `handoff resolve <n>` SHALL exit 2, change nothing, and list `<n>-<key>` of each. `handoff resolve` SHALL also take `<n>-<key>`. Each command that spec-ctx prints for an open question SHALL use `<n>-<key>` when two open questions have that `n`. A command that resolves a question itself SHALL change only the question it means.

Refs: REQ-HND-002, REQ-HND-004, REQ-LOOP-014

#### Scenario: SCN-HND-005-1 One number twice
- **WHEN** two open plan questions of two changes have `n` 7 after a merge, and `handoff resolve 7 --approve "yes"` runs
- **THEN** it exits 2, stderr lists both `7-<key>` forms with their changes, and both files keep their bytes

#### Scenario: SCN-HND-005-2 Resolve by key
- **WHEN** the command that `next --change <c>` prints for one of them runs with `--approve "yes"`
- **THEN** that question is `resolved`, and the other one stays open

#### Scenario: SCN-HND-005-3 One of the two is resolved
- **WHEN** question 7 of one change is resolved, question 7 of another change is open, and `handoff resolve 7 --approve "yes"` runs
- **THEN** the open one is `resolved`, and the other file keeps its bytes

#### Scenario: SCN-HND-005-4 Cap question with a double number
- **WHEN** a cap question of `002/1.1` and an open question of another change have one `n`, and `task done 002/1.1` passes
- **THEN** only the cap question is `resolved`

### Requirement: REQ-HND-006 Old question file
Every command that reads questions SHALL read `.ctx/questions.json` together with `.ctx/questions/`. No command SHALL add a question to `questions.json` after the migration of an old handoff. `handoff resolve` of an open question in it SHALL change that entry in place. A damaged file of either form SHALL exit 2 and name the file.

Refs: REQ-HND-002

#### Scenario: SCN-HND-006-1 Old and new together
- **WHEN** `questions.json` holds question 1 as resolved and question 2 as open, and `handoff ask "x?"` runs
- **THEN** `questions.json` keeps its bytes, `.ctx/questions/` holds question 3, and `handoff write` lists `Q2` and `Q3` as open

#### Scenario: SCN-HND-006-2 Resolve an old one
- **WHEN** `handoff resolve 2 "yes"` runs next
- **THEN** question 2 is `resolved` in `questions.json`, and the file of question 3 keeps its bytes

#### Scenario: SCN-HND-006-3 Damaged file
- **WHEN** one file under `.ctx/questions/` is not valid JSON and `handoff ask "x?"` runs
- **THEN** it exits 2, names that file, and writes nothing

### Requirement: REQ-HND-007 State merges
Two branches of one project that plan, build, and hand off two different changes with spec-ctx commands SHALL merge with no conflict under `.ctx/`. When each branch could see the other one as REQ-IDS-008 says, `check` SHALL give no `duplicate-id`, `duplicate-change-key`, or `duplicate-task-id` after the merge.

Refs: ADR-016, REQ-IDS-008, REQ-CLI-019, REQ-HND-002

#### Scenario: SCN-HND-007-1 Two worktrees
- **WHEN** two worktrees of one clone each run `new change`, `id new`, `handoff ask --plan`, `handoff resolve --approve`, `task start`, `task done`, `handoff ask`, and `handoff write`, commit, and one branch merges the other
- **THEN** git reports no conflict under `.ctx/`, `check` gives none of the three findings, and both open questions are in the list of `status`

#### Scenario: SCN-HND-007-2 Project with old questions
- **WHEN** the same steps run in a project whose base commit holds a `questions.json` with 3 resolved questions
- **THEN** the merge has no conflict, and `questions.json` keeps its bytes

### Requirement: REQ-HND-008 Handoff stays out of git
`init` SHALL add `.ctx/handoff.md` to `.gitignore`. When the index or HEAD holds `.ctx/handoff.md`, `status` SHALL print one stderr line that says to ignore it, run `git rm --cached .ctx/handoff.md`, and commit. No spec-ctx commit SHALL hold a path that git ignores and that its index does not hold. No command SHALL change the index of git to untrack the file.

Refs: REQ-HND-001, REQ-DIST-002, REQ-LOOP-020, ADR-012

#### Scenario: SCN-HND-008-1 Tracked handoff
- **WHEN** git tracks `.ctx/handoff.md` and `status` runs
- **THEN** stderr holds one line with `git rm --cached .ctx/handoff.md`, stdout and the exit code stay as before, and git still tracks the file. The line stays after the `git rm` until a commit holds it. `status --json` prints no such line

#### Scenario: SCN-HND-008-2 Untracked for good
- **WHEN** `.gitignore` lists the handoff, `git rm --cached .ctx/handoff.md` ran with no commit after it, and `commit archive <c>` runs
- **THEN** the index of git still does not hold the handoff, its deletion stays staged, the output holds `left out: .ctx/handoff.md`, and the file stays on disk

#### Scenario: SCN-HND-008-3 Ignored from the start
- **WHEN** `init` ran, `handoff write` ran, and `commit plan <c>` runs
- **THEN** the commit does not hold the handoff, it holds the question files, and no `left out:` line names the handoff

### Requirement: REQ-HND-009 A question on a task
`handoff ask --task <id> "<text>"` SHALL store that task as the `task` of the question, so an agent asks before it starts the task. An unknown, closed, or archived task, and `--task` with `--change`, SHALL exit 2 and write no question.

Refs: REQ-HND-002, REQ-LOOP-041

#### Scenario: SCN-HND-009-1 Ask about a later task
- **WHEN** the current task is 001/1.1 and `handoff ask --task 001/2.1 "Red or blue?"` runs
- **THEN** the question has `task: 001/2.1` and no `stage`, and `next` still returns `work` for 1.1

#### Scenario: SCN-HND-009-2 A bad task
- **WHEN** the task is unknown or closed, or `--change` is there too
- **THEN** it exits 2, and no question file exists
