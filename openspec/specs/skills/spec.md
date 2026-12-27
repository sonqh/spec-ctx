# skills Specification

## Purpose
Three skills teach an agent the loop. They are short because the CLI does the work.

## Requirements

### Requirement: REQ-SKL-001 One skill
`skills/` SHALL hold one skill, `specctx-run`. It SHALL loop: run `specctx next --json`, act on `action`, run `specctx handoff write`, repeat until `action` is `stop` or `human` is true. It SHALL name the exact commands for each of the eleven actions and stop on any other value. Its SKILL.md SHALL be under 60 lines and pass both linters.

Refs: ADR-006, ADR-016

#### Scenario: SCN-SKL-001-1 Line budget
- **WHEN** each SKILL.md is counted
- **THEN** none exceeds 60 lines

#### Scenario: SCN-SKL-001-2 Lint
- **WHEN** both linters run on each SKILL.md with baseline 0
- **THEN** all exit 0

#### Scenario: SCN-SKL-001-3 Every action has its commands
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it names `specctx next --json`, `specctx handoff write`, and each of `plan`, `cite`, `start`, `work`, `fix`, `repair`, `gate`, `archive`, `ask`, `stop`, `skill`
- **THEN** it names the skill `openspec-propose`
- **THEN** it names `specctx task start <t>`, `specctx task done <t>`, `specctx gate --strict`, `specctx query --change <c> --kind req`, and `specctx check --strict`

#### Scenario: SCN-SKL-001-4 Aliases
- **WHEN** the test lists the folders of `skills/`
- **THEN** `specctx-run` is the only one, and no alias of it is there

#### Scenario: SCN-SKL-001-5 No bypass
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it says never to tick a checkbox by hand and never to use `--manual` on a task with a Verify command
- **THEN** it says never to call `/opsx:apply` and never to read `openspec/specs/` directly

### Requirement: REQ-SKL-002 Install paths
`specctx init --skills` SHALL copy every folder under `skills/` to `.claude/skills/` and `.agents/skills/`. `npx skills add sonqh/spec-ctx` SHALL install the same folders. A test SHALL fail if the copies differ from `skills/`. `init` SHALL delete no skill folder of a project.

#### Scenario: SCN-SKL-002-1 Copies match
- **WHEN** `init --skills` runs
- **THEN** `diff -r skills/ .claude/skills/` for every folder under `skills/` is empty

#### Scenario: SCN-SKL-002-2 Old copies stay
- **WHEN** `init --skills --force` runs in a project that holds the folders `specctx-bootstrap`, `specctx-next`, and `specctx-done` of release 0.8.0
- **THEN** it writes the two files of `specctx-run`, and each old file keeps its bytes

### Requirement: REQ-SKL-003 Plan and archive steps
`specctx-run` SHALL take the change name of `plan` from the request in kebab case and read requirements with `specctx bundle` or `specctx query`, never `openspec show`. The plan stop SHALL run the command that `next` prints. `archive` SHALL run the steps of `operations.archive.guidance`, then the `command` field, then the post-archive checks. A step that names a later moment SHALL wait for it. The skill SHALL name no OpenSpec command.

Refs: REQ-SKL-001, REQ-LOOP-005, REQ-LOOP-009

#### Scenario: SCN-SKL-003-1 Plan steps
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it names `kebab case`, `specctx bundle`, `specctx query`, `openspec show`, and `specctx next --json` in the `plan` bullet, and it does not name `plan ready for`

#### Scenario: SCN-SKL-003-2 Archive steps
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it names `operations.archive.guidance`, the `command` field, and `specctx archive`, and it says that a step with a later moment waits. It does not name `openspec-archive-change` or `fission-ai`

### Requirement: REQ-SKL-004 Gate at the plan step and the archive approval
The `plan` step of `specctx-run` SHALL run `specctx gate --strict` before the plan stop. The skill SHALL name `specctx id new --count <n>` for several IDs of one kind. The `archive` step SHALL run `specctx handoff ask --change <c> "archive <c>?"` when `human` is true, and SHALL run the archive steps when `human` is false after an approval. The skill SHALL stay under 60 lines and pass both linters.

Refs: REQ-SKL-001, REQ-SKL-003, REQ-LOOP-007

#### Scenario: SCN-SKL-004-1 Plan step
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** the `plan` bullet names `specctx gate --strict` and `specctx id new --count <n>`

#### Scenario: SCN-SKL-004-2 Archive step
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** the `archive` bullet names `specctx handoff ask --change <c> "archive <c>?"` and the case after the approval, and the `repair` bullet runs the command in the `command` field

### Requirement: REQ-SKL-005 Overrides and the stale route
`specctx-run` SHALL say that it overrides the upstream `openspec-propose` skill. Its `plan` bullet holds the planning steps. It reads specs with `specctx bundle` or `specctx query` instead of `openspec show`, and it never runs the closing `/opsx:apply`. The `repair` bullet SHALL name `task reverify` and sort a failure as a regression, an obsolete Verify, or an environment fault. The packaged copy SHALL equal `skills/specctx-run/SKILL.md`.

Refs: REQ-SKL-001, REQ-SKL-002, REQ-SKL-003, REQ-LOOP-008

#### Scenario: SCN-SKL-005-1 Overrides
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it names `overrides`, `openspec-propose`, `openspec show`, `specctx bundle`, and `/opsx:apply`

#### Scenario: SCN-SKL-005-2 Stale route
- **WHEN** the test reads the `repair` bullet of `skills/specctx-run/SKILL.md`
- **THEN** it names `task reverify`, `regression`, `obsolete`, and `environment`, and says never to weaken a Verify

#### Scenario: SCN-SKL-005-3 Packaged copy
- **WHEN** the test decodes `skills/specctx-run/SKILL.md` from the packaged assets
- **THEN** the bytes equal the file under `skills/`

### Requirement: REQ-SKL-006 Block, sync, and warnings
`specctx-run` SHALL name `specctx bundle <REQ> --block` under the rule that forbids `openspec show`. It SHALL say that a MODIFIED block keeps every scenario title unchanged. It SHALL name `bun run build && node dist/cli.js init --skills --force` for the skill copies. It SHALL warn that `gate` counts the Refs line, and that the CHANGELOG entry goes under `## Unreleased`. The drift test message SHALL name the same command.

Refs: REQ-SKL-002, REQ-SKL-003, REQ-QRY-004

#### Scenario: SCN-SKL-006-1 Block rule
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** the rule with `openspec show` names `--block` and says that a MODIFIED block keeps every scenario title

#### Scenario: SCN-SKL-006-2 Sync line
- **WHEN** the test reads the skill and `tests/init/drift.test.ts`
- **THEN** both name `bun run build && node dist/cli.js init --skills --force`

#### Scenario: SCN-SKL-006-3 Warnings
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it names `Refs line`, `500`, and `## Unreleased`

### Requirement: REQ-SKL-007 The skill commits at the stops
The `specctx-run` skill SHALL run `specctx commit plan <c>` after the human approves the plan, and `specctx commit archive <c>` after the archive steps and `handoff write`. It SHALL run no other git commit.

Refs: ADR-012, REQ-LOOP-020

#### Scenario: SCN-SKL-007-1 Skill text
- **WHEN** a test reads `skills/specctx-run/SKILL.md`
- **THEN** the plan step names `commit plan <c>`, the archive step names `commit archive <c>`, and the text holds no `git commit`

### Requirement: REQ-SKL-008 Native planning steps
The `plan` bullet and a `Planning artifacts` section of `specctx-run` SHALL give the planning steps and the section skeleton of `proposal.md`, `specs/<capability>/spec.md`, `design.md`, and `tasks.md`. They SHALL name no `openspec` command. The steps use `specctx` commands only.

Refs: REQ-SKL-003, REQ-SKL-005, REQ-LOOP-024

#### Scenario: SCN-SKL-008-1 Plan text
- **WHEN** a test reads the `plan` bullet and the `Planning artifacts` section of `skills/specctx-run/SKILL.md`
- **THEN** they name `new change`, `specctx context`, `proposal.md`, `specs/<capability>/spec.md`, `design.md`, and `tasks.md`, and name no `openspec` command

#### Scenario: SCN-SKL-008-2 Copies
- **WHEN** a test reads `.claude/skills/specctx-run/SKILL.md` and `.agents/skills/specctx-run/SKILL.md`
- **THEN** both equal `skills/specctx-run/SKILL.md`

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

### Requirement: REQ-SKL-014 Skills in the loop
`specctx-run` SHALL hold a bullet for `skill`. It SHALL say to run the named skill or agent, fix what it finds, and write the true result. The rules SHALL say how a user adds a skill to each plan or review.

Refs: ADR-017, REQ-LEARN-002, REQ-SKL-005

#### Scenario: SCN-SKL-014-1 The bullet
- **WHEN** the test reads the `skill` bullet
- **THEN** it names `specctx ran` and covers a tool that does not have the skill. It says to repair the plan files directly before the approval. After the build it says to repair code through `task reopen` and `task done`, and to run `ran` last

#### Scenario: SCN-SKL-014-2 A new skill for each plan or review
- **WHEN** the user asks for a skill at each plan or review
- **THEN** the rules say to add its name to `[skills]` in `spec-ctx.toml`

### Requirement: REQ-SKL-015 Ask early
`specctx-run` SHALL say to ask for the approval with the proposal alone. The proposal lists each choice of the owner with a recommendation. After the approval, a new choice of the owner SHALL become a question at once, before the edit, with `handoff ask --task`. Then the agent runs `next` and goes on with other work. The agent SHALL make each choice that is easy to undo, and list it at the end.

Refs: ADR-016, REQ-LOOP-041, REQ-LOOP-042, REQ-HND-009

#### Scenario: SCN-SKL-015-1 The rule
- **WHEN** the test reads the skill
- **THEN** the `plan` bullet asks with the proposal alone, and the rules name `specctx handoff ask --task`, `before the edit`, and the list of the choices at the end. The skill stays under 60 lines

### Requirement: REQ-SKL-016 One full test run
`specctx-run` SHALL say that a Verify runs the tests of its task, and never the full tests of the project. With `state: gate_due`, it SHALL run the full tests once, and then `gate --strict`. So `next` still asks for the gate when that run did not end. With `[loop] archive = "auto"`, an archive step of the project can hold that run instead. When a test fails there, the agent SHALL reopen the task that caused it.

Refs: ADR-016, REQ-SKL-012, REQ-GOV-009

#### Scenario: SCN-SKL-016-1 The plan
- **WHEN** the test reads the `tasks.md` bullet of the skill
- **THEN** it says that a Verify never runs the full tests, and it puts only the docs into the last group

#### Scenario: SCN-SKL-016-2 The gate
- **WHEN** the test reads the `gate` bullet of the skill
- **THEN** it has the one full run before `gate --strict`, the exception for an archive step with `auto`, and `task reopen` for a failure
