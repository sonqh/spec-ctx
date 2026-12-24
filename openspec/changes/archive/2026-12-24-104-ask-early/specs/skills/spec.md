## MODIFIED Requirements

### Requirement: REQ-SKL-001 One skill
`skills/` SHALL hold `specctx-run`. It SHALL loop: run `specctx next --json`, act on `action`, run `specctx handoff write`, repeat until `action` is `stop` or `human` is true. It SHALL name the exact commands for each of the eleven actions and stop on any other value. `specctx-bootstrap`, `specctx-next`, and `specctx-done` SHALL stay for one release as aliases that name `specctx-run`. Each SKILL.md SHALL be under 60 lines and pass both linters.

Refs: ADR-006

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
- **WHEN** the test reads the SKILL.md of `specctx-bootstrap`, `specctx-next`, and `specctx-done`
- **THEN** each has six lines, keeps its own `name:`, and names `specctx-run`

#### Scenario: SCN-SKL-001-5 No bypass
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it says never to tick a checkbox by hand and never to use `--manual` on a task with a Verify command
- **THEN** it says never to call `/opsx:apply` and never to read `openspec/specs/` directly

## ADDED Requirements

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

## REMOVED Requirements

### Requirement: REQ-SKL-011 Skills and lessons in the loop
**Reason**: The learn step goes. REQ-SKL-014 keeps the part on the skills.
**Migration**: None.
