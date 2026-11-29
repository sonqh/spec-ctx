## ADDED Requirements

### Requirement: REQ-CHK-013 Verify misses the cited requirement
`check` SHALL report `verify-misses-req` for a ticked task of an active change with a cited REQ and a Verify that is not weak. It SHALL fire when the Verify names indexed test files and none has a `Covers:` line for a cited REQ. A token with `/` or `.` names a test file by its path, a folder above it, or a glob. `check --strict` SHALL count it as hard. Plain `check` SHALL print it as a warning. `baseline write` SHALL record it.

Refs: REQ-CHK-005, REQ-CHK-002, REQ-ADOPT-005

#### Scenario: SCN-CHK-013-1 A test of another requirement
- **WHEN** a ticked task cites REQ-AAA-001 with Verify: `bun test tests/b.test.ts`, and `tests/b.test.ts` has only `// Covers: REQ-BBB-001`
- **THEN** `check --strict` prints `verify-misses-req` for the task at its `tasks.md` line with the detail `REQ-AAA-001`, and exits 1

#### Scenario: SCN-CHK-013-2 A folder, a glob, or a cwd reaches the covering test
- **WHEN** four ticked tasks cite REQ-AAA-001 with Verify: `bun test tests/`, Verify: `bun test tests/*.test.ts`, Verify: `cwd=tests bun test a.test.ts`, and Verify: `cwd=tests bun test .`, and `tests/a.test.ts` has `// Covers: REQ-AAA-001`
- **THEN** `check --strict` prints no `verify-misses-req` finding

#### Scenario: SCN-CHK-013-3 Open tasks and plain check
- **WHEN** the task of SCN-CHK-013-1 is open, and then it is ticked and `check` runs without `--strict`
- **THEN** the open task gives no finding, and plain `check` prints `warning: verify-misses-req <task> <file>:<line>` and exits 0

#### Scenario: SCN-CHK-013-4 Baseline and hint
- **WHEN** `baseline write` runs on the tree of SCN-CHK-013-1, and then a second ticked task gets the same finding
- **THEN** `check --strict` reports only the second task, prints `baselined: 1`, and prints the hint `Run a test file with a Covers tag for a cited REQ, or cite the REQ that the test covers.`

#### Scenario: SCN-CHK-013-5 No test file named
- **WHEN** `test/x.test.ts` covers only REQ-BBB-001, and ticked tasks cite REQ-AAA-001 with Verify: `npm test`, `node dist/cli.js lint tells README.md`, and `true`. Or the repo has no `Covers:` line
- **THEN** `check --strict` prints no `verify-misses-req` finding
