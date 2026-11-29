## ADDED Requirements

### Requirement: REQ-TASK-014 Task done names a weak oracle
After a passing `task done`, the command SHALL run the rule `verify-misses-req` for the closed task. It SHALL print a finding on stderr as `warning: verify-misses-req <task>: <hint>`. `--json` SHALL gain `warnings` with `rule` and `hint` only when a finding exists. Stdout and the exit code SHALL stay the same.

Refs: REQ-TASK-002, REQ-CHK-013

#### Scenario: SCN-TASK-014-1 Warning on close
- **WHEN** `task done` passes for a task that cites REQ-AAA-001 with Verify: `bun test tests/b.test.ts`, and `tests/b.test.ts` covers only REQ-BBB-001
- **THEN** stderr holds `warning: verify-misses-req <task>:` and the hint, stdout is the usual done line, and the exit code is 0

#### Scenario: SCN-TASK-014-2 JSON and a clean close
- **WHEN** the same close runs with `--json`, and then a second task closes with a Verify that runs a test covering its REQ
- **THEN** the first JSON holds `warnings` with the rule and the hint, and the second JSON has no `warnings` key and stderr holds no warning
