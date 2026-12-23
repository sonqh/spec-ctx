## ADDED Requirements

### Requirement: REQ-SKL-011 Skills and lessons in the loop
`specctx-run` SHALL hold a bullet for `skill` and one for `learn`. The `skill` bullet SHALL say to run the named skill or agent, fix what it finds, and write the true result. The `learn` bullet SHALL name the three answers. The rules SHALL say to note each correction of the user at once. No lesson edits a test, Verify, skill, or gate. In the `plan` bullet, a request of the user SHALL come before a proposal.

Refs: ADR-017, REQ-LEARN-002, REQ-LEARN-006, REQ-SKL-005

#### Scenario: SCN-SKL-011-1 The places
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it finds both bullets with `specctx ran`, `learn none`, `learn test`, and `learn propose`. The `skill` bullet covers a tool that does not have the skill. The rules hold `specctx learn note`

#### Scenario: SCN-SKL-011-2 A fault from a review
- **WHEN** the test reads the `skill` bullet
- **THEN** it says to repair the plan files directly before the approval. After the build it says to repair code through `task reopen` and `task done`, and to run `ran` last

#### Scenario: SCN-SKL-011-3 A plan that nobody wants
- **WHEN** the test reads the `plan` bullet
- **THEN** it holds `proposal_open`. For a user who does not want the change it names `learn drop` and the removal of the change folder

#### Scenario: SCN-SKL-011-4 A new skill for each plan or review
- **WHEN** the user asks for a skill at each plan or review
- **THEN** the rules say to add its name to `[skills]` in `spec-ctx.toml`

## MODIFIED Requirements

### Requirement: REQ-SKL-001 One skill
`skills/` SHALL hold `specctx-run`. It SHALL loop: run `specctx next --json`, act on `action`, run `specctx handoff write`, repeat until `action` is `stop` or `human` is true. It SHALL name the exact commands for each of the twelve actions and stop on any other value. `specctx-bootstrap`, `specctx-next`, and `specctx-done` SHALL stay for one release as aliases that name `specctx-run`. Each SKILL.md SHALL be under 60 lines and pass both linters.

Refs: ADR-006

#### Scenario: SCN-SKL-001-1 Line budget
- **WHEN** each SKILL.md is counted
- **THEN** none exceeds 60 lines

#### Scenario: SCN-SKL-001-2 Lint
- **WHEN** both linters run on each SKILL.md with baseline 0
- **THEN** all exit 0

#### Scenario: SCN-SKL-001-3 Every action has its commands
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it names `specctx next --json`, `specctx handoff write`, and each of `plan`, `cite`, `start`, `work`, `fix`, `repair`, `gate`, `archive`, `ask`, `stop`, `skill`, `learn`
- **THEN** it names the skill `openspec-propose`
- **THEN** it names `specctx task start <t>`, `specctx task done <t>`, `specctx gate --strict`, `specctx query --change <c> --kind req`, and `specctx check --strict`

#### Scenario: SCN-SKL-001-4 Aliases
- **WHEN** the test reads the SKILL.md of `specctx-bootstrap`, `specctx-next`, and `specctx-done`
- **THEN** each has six lines, keeps its own `name:`, and names `specctx-run`

#### Scenario: SCN-SKL-001-5 No bypass
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it says never to tick a checkbox by hand and never to use `--manual` on a task with a Verify command
- **THEN** it says never to call `/opsx:apply` and never to read `openspec/specs/` directly
