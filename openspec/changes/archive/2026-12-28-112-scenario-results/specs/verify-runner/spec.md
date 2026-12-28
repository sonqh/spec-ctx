## ADDED Requirements

### Requirement: REQ-VER-018 JUnit reports
`[verify] junit` in `spec-ctx.toml` SHALL hold globs of JUnit XML files, relative to the project root. The default is an empty list. A glob that is absolute or holds `..` SHALL be a config error. The reader SHALL give each `testcase` one state: `failed` with a `failure` or `error` child, else `skipped` with a `skipped` child or the status `notrun` or `disabled`, else `passed`. A file that is no well formed JUnit XML SHALL be unreadable.

Refs: ADR-001, ADR-016, REQ-DIST-002

#### Scenario: SCN-VER-018-1 Reports of four runners
- **WHEN** the reports of `bun test`, `node --test`, vitest, and pytest each hold one passed, one failed, and one skipped test
- **THEN** the reader gives each report one test in each state

#### Scenario: SCN-VER-018-2 A report that breaks off
- **WHEN** a report ends before its root element closes, or its root is `coverage`
- **THEN** the reader gives no test and one reason

#### Scenario: SCN-VER-018-3 Markup inside a failure
- **WHEN** a comment or the CDATA section of a failure holds `<testcase name="x"/>`
- **THEN** the reader counts no test for that text

#### Scenario: SCN-VER-018-4 A path outside the project
- **WHEN** `junit` is `["../out.xml"]`, `["/tmp/out.xml"]`, or `5`
- **THEN** the command exits 2 with one line that names `verify.junit`

#### Scenario: SCN-VER-018-5 Another checkout
- **WHEN** a glob with `**` also reaches `node_modules` and a git worktree below the root
- **THEN** the reader takes no report from them

### Requirement: REQ-VER-019 Result of a scenario
A test SHALL belong to a scenario when a name holds the ID. The name is the one of the test or of its class, not of a suite around it. The form with `_` for each `-` SHALL count too. A `Covers:` tag SHALL give no result. With several tests, the worst state SHALL win: `failed`, then `skipped`, then `passed`. A scenario with no test in a report SHALL have the state `no result`.

Refs: ADR-002, REQ-VER-018

#### Scenario: SCN-VER-019-1 Both forms of the ID
- **WHEN** one test has the name `SCN-UA-004-1 valid code` and another has `test_SCN_UA_004_2_expired`
- **THEN** the first gives a result to SCN-UA-004-1, and the second gives one to SCN-UA-004-2

#### Scenario: SCN-VER-019-2 A longer number
- **WHEN** the only test has the name `SCN-UA-004-12 lockout`
- **THEN** SCN-UA-004-1 has the state `no result`

#### Scenario: SCN-VER-019-3 The worst state wins
- **WHEN** two tests name SCN-UA-004-1, and one passed and one skipped
- **THEN** the state is `skipped`

#### Scenario: SCN-VER-019-4 A tag is no result
- **WHEN** a test file has a `Covers:` tag for SCN-UA-004-2, and no test name holds that ID
- **THEN** the state is `no result`

#### Scenario: SCN-VER-019-5 A failed parent test
- **WHEN** a `node --test` parent names SCN-UA-004-1 and fails after a passed step, so its report shows a suite with no failure
- **THEN** SCN-UA-004-1 has the state `no result`, not `passed`

### Requirement: REQ-VER-020 Results command
`specctx results [change|ID]` SHALL print each requirement, its scenarios with their states, the totals, and each report with its number of tests. With no argument it SHALL print the main specs and the active changes. It SHALL mark a report, and each result from it, as old when a code or test file is newer. It SHALL write nothing and run no test. An unreadable report SHALL give exit 1. No `junit` key SHALL give exit 2. `--json` SHALL hold the same facts.

Refs: ADR-016, REQ-VER-018, REQ-VER-019

#### Scenario: SCN-VER-020-1 The table
- **WHEN** a report has a passed test for SCN-AAA-001-1 and a skipped test for SCN-AAA-001-2
- **THEN** `results` prints both under REQ-AAA-001 with `passed` and `skipped`, prints the totals, and exits 0

#### Scenario: SCN-VER-020-2 One change or one ID
- **WHEN** the argument is a change, active or archived, a requirement, or a scenario
- **THEN** the table holds only the requirements of the change, or the one requirement. An unknown argument exits 2

#### Scenario: SCN-VER-020-3 An old report
- **WHEN** a test file changes after the report
- **THEN** the line of the report names the newer file, and each result from the report ends with `(old report)`

#### Scenario: SCN-VER-020-4 No report yet
- **WHEN** no file matches the globs
- **THEN** every scenario has `no result`, and one line says that no report matches

#### Scenario: SCN-VER-020-5 An unreadable report
- **WHEN** one report of two is not well formed
- **THEN** the table still prints, the line of that report has the reason, and the exit code is 1

#### Scenario: SCN-VER-020-6 No key
- **WHEN** `spec-ctx.toml` has no `junit` key
- **THEN** `results` exits 2, and the line names `[verify] junit`

#### Scenario: SCN-VER-020-7 A renamed and a removed requirement
- **WHEN** the argument is a change that renames one requirement and removes another
- **THEN** the renamed one has its rows, and the removed one has one line that says so and counts in no total
