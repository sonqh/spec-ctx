## RENAMED Requirements

- FROM: `### Requirement: REQ-TASK-014 Task done names a weak oracle`
- TO: `### Requirement: REQ-TASK-014 Task done refuses a weak oracle`

## MODIFIED Requirements

### Requirement: REQ-TASK-001 Next task
`specctx task next [--change <name>]` SHALL print the open task that REQ-LOOP-034 picks. It SHALL print `<id>  <text>`, then the REQ IDs the task cites, then its Verify command. With no open task it SHALL print `no open task. Every task in the active changes is done. Next: archive <change>.` and exit 1. With no free lane it SHALL print the reason of `next` and exit 1. `--json` SHALL include `id`, `text`, `reqs`, `verify`, `bundle_command`.

Refs: REQ-LOOP-034

#### Scenario: SCN-TASK-001-1 Order within a group
- **WHEN** tasks 2.1 is open and 2.2 is open
- **THEN** `task next` prints 2.1

#### Scenario: SCN-TASK-001-2 Skip done
- **WHEN** 1.1 and 1.2 are done and 1.3 is open
- **THEN** `task next` prints 1.3

#### Scenario: SCN-TASK-001-3 Nothing open
- **WHEN** every task in the active change `009-x` is done
- **THEN** it prints `no open task. Every task in the active changes is done. Next: archive 009-x.` and exits 1

#### Scenario: SCN-TASK-001-4 Busy lanes
- **WHEN** the only open lane runs in another worktree
- **THEN** `task next` prints the reason that `next` gives and exits 1

### Requirement: REQ-TASK-014 Task done refuses a weak oracle
Before it runs the Verify command, `task done` SHALL run the rule `verify-misses-req` for the task on a fresh index, with the baseline applied. With a finding it SHALL exit 1, print the rule, the task, the REQs, and the hint, and leave the box as it was. It SHALL write no evidence and no fail file, and it SHALL not run the command. `--manual` SHALL stay as it was.

Refs: REQ-TASK-002, REQ-CHK-013

#### Scenario: SCN-TASK-014-1 Warning on close
- **WHEN** `task done` runs for a task that cites REQ-AAA-001 with Verify: `bun test tests/b.test.ts`, and `tests/b.test.ts` covers only REQ-BBB-001
- **THEN** it exits 1, stderr names `verify-misses-req`, the task, REQ-AAA-001, and the hint. The box stays `[ ]`, and no evidence and no fail file exist. `--json` prints the rule and the hint

#### Scenario: SCN-TASK-014-2 JSON and a clean close
- **WHEN** the test file gains `// Covers: REQ-AAA-001`, or the Verify line names a test that covers it, and `task done` runs again
- **THEN** it runs the command and closes the task

#### Scenario: SCN-TASK-014-3 No test file named
- **WHEN** the Verify is `npm test` or names no indexed test file
- **THEN** `task done` works as before

#### Scenario: SCN-TASK-014-4 Baselined finding
- **WHEN** the finding is in `.ctx/baseline.json`, and `next` returns `repair` with `task done` for the task
- **THEN** `task done` closes the task as before

#### Scenario: SCN-TASK-014-5 Hand tick with a weak oracle
- **WHEN** a hand ticked a task with no evidence, its Verify runs no test of the cited REQ, and no baseline holds the finding
- **THEN** `next` returns `repair` with `state: oracle_missing` and the reopen command, not `task done`, also while other tasks are open

#### Scenario: SCN-TASK-014-6 The current task has a weak oracle
- **WHEN** the Verify of the current task runs no test of the cited REQ
- **THEN** the reason of `next` says that `task done` refuses, and names the requirement to cover
