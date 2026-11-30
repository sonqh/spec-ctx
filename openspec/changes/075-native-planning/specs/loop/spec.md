## ADDED Requirements

### Requirement: REQ-LOOP-023 Native planning state
`next` SHALL take the planning state from the files of the change. For `spec-driven` the artifacts are `proposal`, `specs`, `design`, and `tasks`. An artifact counts as done when its file exists. `specs` is `specs/**/*.md`. `design` and `specs` need `proposal`. `tasks` needs both. `skip_specs: true` in `.openspec.yaml` counts `specs` as done too. The state SHALL equal `status --json` of OpenSpec 2.2.0 on the goldens.

Refs: REQ-LOOP-001, ADR-011

#### Scenario: SCN-LOOP-023-1 Stages
- **WHEN** `next` reads a change with no file, then `proposal.md`, then `specs/cap/spec.md` too, then `design.md`, then `tasks.md`
- **THEN** the artifact states and `isPlanningComplete` equal the `status --change <c> --json` golden of OpenSpec 2.2.0 at each stage. Planning completes only at the last

#### Scenario: SCN-LOOP-023-2 Edges
- **WHEN** `specs/` holds only a non-Markdown file, then `specs/a/b/spec.md`, then no file under `skip_specs: true` with `proposal.md`
- **THEN** `specs` stays open for the first. It counts as done for the second and the third, so `design` is next for the third. Each equals the golden

#### Scenario: SCN-LOOP-023-3 No OpenSpec process
- **WHEN** `SPECCTX_OPENSPEC` names a script that writes a marker file under a temp dir. Then `new change`, `next` at each planning stage, `check --strict`, and `gate --strict` run
- **THEN** the marker file does not exist at the end, and `next` shows `state: planning` before the last artifact

### Requirement: REQ-LOOP-024 Planning step and schema
While planning is open, `next` SHALL print `action: plan`, `human: true`, and a command `Write <path> of <c>, the <artifact> artifact. See the plan action of specctx-run.` for the first artifact in order whose needs have a file. OpenSpec 2.2.0 names the same artifact. A schema other than `spec-driven` SHALL give `action: stop` and `state: planning_unsupported`.

Refs: REQ-LOOP-023, REQ-LOOP-001

#### Scenario: SCN-LOOP-024-1 Step text
- **WHEN** `next --json` runs on a change with no file, then with `proposal.md`, then with `proposal.md` and `specs/`
- **THEN** the commands are `Write proposal.md of <c>, the proposal artifact. See the plan action of specctx-run.`, then the same with `specs/<capability>/spec.md` and `specs`, then the same with `design.md` and `design`. Each artifact equals the one in `nextSteps[0]` of the golden

#### Scenario: SCN-LOOP-024-2 Unsupported schema
- **WHEN** `.openspec.yaml` says `schema: custom`, and `next --json` runs
- **THEN** `action` is `stop`, `state` is `planning_unsupported`, and the reason names `custom` and `spec-driven`

#### Scenario: SCN-LOOP-024-3 Complete planning
- **WHEN** all four artifacts exist and the tasks cite requirements
- **THEN** `next` goes on to the citation, start, and later rules, and prints no `state: planning`

## MODIFIED Requirements

### Requirement: REQ-LOOP-001 Next command
`specctx next [--json] [--change <c>]` SHALL read the files and write none. `--json` prints one object with the sorted keys `action`, `attempt`, `change`, `command`, `human`, `max_attempts`, `reason`, `state`, `task`, `tasks`. `action` SHALL be one of `plan`, `cite`, `start`, `work`, `fix`, `repair`, `gate`, `archive`, `ask`, `stop`. The human form prints `action:` first and ends with `next: <command>`.

Refs: ADR-006, REQ-CLI-007, REQ-LOOP-002, REQ-LOOP-023

#### Scenario: SCN-LOOP-001-1 Closed enum
- **WHEN** `next --json` runs on a project in every state of the decision order
- **THEN** every `action` is in the list of ten and every object has the ten keys in sorted order. No file under `.ctx/` changes except the index cache

#### Scenario: SCN-LOOP-001-2 Plan states
- **WHEN** no folder exists under `openspec/changes/` except `archive`, or the change files leave an artifact undone, or `.openspec.yaml` names a schema other than `spec-driven`
- **THEN** `next` prints `action: plan` with `human: true` and the command `<run> new change <name>`, then `action: plan` with the step of REQ-LOOP-024 as the command, then `action: stop` with `state: planning_unsupported`

#### Scenario: SCN-LOOP-001-3 Task states
- **WHEN** planning is complete and the change moves through five states. First a task with no REQ. Then a `[x]` task with no evidence. Then a current task with no fail file. Then a current task with one fail file. Then an open task with no current task
- **THEN** `next` prints `cite` with `specctx query --change <c> --kind req`, then `repair` with `specctx task done <t>`, then `work` with `specctx task done <t>`. Then `fix` with `attempt: 1` and the reason of REQ-LOOP-006. Then `start` with `specctx task start <t>`

#### Scenario: SCN-LOOP-001-4 Finish states
- **WHEN** every task has `[x]` and evidence, and `.ctx/gate-log.jsonl` has no `ok: true` line after the newest evidence, then has one. Then an open question names a task of the change
- **THEN** `next` prints `gate` with `specctx gate --strict`, then `archive` with `human: true` and the command of REQ-LOOP-007 under `[loop] archive = "ask"`, or with `human: false` and `specctx archive <c> -y` under `"auto"`. Then `ask` with `human: true` and the question text as the reason before any other rule

### Requirement: REQ-LOOP-022 Native archive command
At the `archive` action `next` SHALL print the command `<run> archive <c> -y`, where `<run>` is `[cli] run`. The last line of `status` SHALL equal it. Neither SHALL name `[gate] openspec` or `SPECCTX_OPENSPEC` for the archive. The no-change plan stop prints `<run> new change <name>` the same way.

Refs: REQ-LOOP-001, REQ-LOOP-007, REQ-CLI-010, REQ-CLI-013

#### Scenario: SCN-LOOP-022-1 Native command
- **WHEN** `[cli] run` is `node dist/cli.js`, `[loop] archive` is `auto`, and every task has `[x]` and evidence after a passing gate
- **THEN** `next --json` has `action: archive` and `command: node dist/cli.js archive 001-x -y`, and the last line of `status` is `next: node dist/cli.js archive 001-x -y`
