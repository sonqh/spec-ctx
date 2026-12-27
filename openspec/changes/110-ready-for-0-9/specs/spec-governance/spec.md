## MODIFIED Requirements

### Requirement: REQ-GOV-006 README order
`README.md` SHALL open with a headline of at most 25 words that names `task`. It SHALL show a task context example, a quickstart for an existing project, and the other lookups before the optional workflow. It SHALL promise only what the last release does. Its figures SHALL need no edit for a release. The six demo clips remain under `docs/demo/clips/`.

Refs: REQ-GOV-003

#### Scenario: SCN-GOV-006-1 First screen
- **WHEN** a reader opens `README.md`
- **THEN** line 3 has at most 25 words and contains `task`. The picture, the context example, the quickstart, the lookup table, and the optional workflow appear in that order

#### Scenario: SCN-GOV-006-2 Maintainer content moved
- **WHEN** `grep -c "^## Develop" README.md` runs
- **THEN** it prints 0 and `docs/CONTRIBUTING.md` has that section

#### Scenario: SCN-GOV-006-3 Current ratio
- **WHEN** the test reads the picture of `README.md` and its text for a screen reader
- **THEN** both hold the same three figures, and the figure for `context` equals the default budget of the engine
- **AND** `README.md` names no file of `docs/metrics/`

#### Scenario: SCN-GOV-006-4 Graph and life cycle
- **WHEN** the test reads `docs/reference.md`
- **THEN** its `## How it finds the context` holds a fenced `mermaid` block that names `REQ-UA-004` and `Covers`, and its `## The specctx-run skill` names `specctx-run` and `handoff write`

#### Scenario: SCN-GOV-006-5 Task context example
- **WHEN** the test reads `## See what your agent gets`
- **THEN** the example uses `context` and shows a requirement, a scenario, and tagged code and test locations
- **AND** each line of it is in the output of that command on the toy project of `docs/getting-started.md`, in the same order

### Requirement: REQ-GOV-012 README try-it block
`docs/getting-started.md` SHALL hold `## Try it on a toy project`, and the README SHALL link it. Its bash block sits between `<!-- try:begin -->` and `<!-- try:end -->`. It runs `init --all`, `adopt`, `query`, `bundle`, and `context` with `npx -y spec-ctx` and `sed -i.bak`, runs no `task` command, and exits 0 in an empty directory under bash 3.2 and bash 5. A test SHALL run it with the local `dist/cli.js` in a temp dir. Its project is the shop of the README.

Refs: REQ-GOV-008, REQ-GOV-003

#### Scenario: SCN-GOV-012-1 The block runs
- **WHEN** the test replaces `npx -y spec-ctx` in the marked block with `node <root>/dist/cli.js` and runs it with bash in an empty temp dir
- **THEN** it exits 0, and the block holds no `task start`, `task done`, or `handoff` line
- **AND** the output of `context free-delivery/1.1` holds `REQ-ORD-002`, `SCN-ORD-002-1`, and `src/delivery.ts`
- **AND** the output of `context src/delivery.ts` holds `REQ-ORD-002`
- **AND** the same holds under `/bin/bash` when that file exists and is not the bash on the PATH

#### Scenario: SCN-GOV-012-2 Place and markers
- **WHEN** the test reads `docs/getting-started.md` and `README.md`
- **THEN** the guide holds the `## Try it on a toy project` heading and each of the two markers once, begin before end. The README holds no marker and links the guide

#### Scenario: SCN-GOV-012-3 Two notes under the block
- **WHEN** the test reads the lines after `<!-- try:end -->`
- **THEN** one line says that `context` prints the rule of the task and names its code and its test
- **AND** one line says that the block uses no loop command and points to `## The specctx-run skill` in `docs/reference.md`

#### Scenario: SCN-GOV-012-4 No npx call in the test
- **WHEN** the test runs the block with a recording `npx` first on the `PATH`
- **THEN** the recording `npx` gets no call

#### Scenario: SCN-GOV-012-5 A paste into zsh
- **WHEN** the test reads the block without the text of its files
- **THEN** no line holds a `#` comment, because an interactive zsh takes a pasted one as a command and the block stops

## ADDED Requirements

### Requirement: REQ-GOV-035 Upgrade in the middle of the work
A test SHALL open a project that release 0.8.0 left, at each recorded moment of one change. `next` SHALL give what 0.8.0 gave there, and the test SHALL name the requirement behind each difference. From each moment between the proposal and the archive, the test SHALL act on `next` until the archive. It SHALL need no network and no old release. `scripts/record-upgrade.sh <version>` SHALL record the moments of a release.

Refs: ADR-016, REQ-LOOP-001, REQ-LOOP-042

#### Scenario: SCN-GOV-035-1 The next action
- **WHEN** the test unpacks each recorded moment and runs `next --json`
- **THEN** `action`, `state`, `task`, and `human` equal the recorded values. Only the moment with a proposal and no other plan file differs, because the plan question comes earlier (REQ-LOOP-042)

#### Scenario: SCN-GOV-035-2 The rest of the work
- **WHEN** the test acts on each `next` from a moment between the proposal and the approved archive
- **THEN** the change reaches the archive, the main spec holds its new text, and `check --strict` exits 0

#### Scenario: SCN-GOV-035-3 The recorded states
- **WHEN** the test reads the recorded values
- **THEN** they hold a plan question, a started task, a failed Verify, a question on a task, stale evidence, and an approved archive
