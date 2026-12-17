## ADDED Requirements

### Requirement: REQ-VER-014 Scenario reports for a task

For a task with a result contract, the runner SHALL require a fresh report for this run from its Verify command. The report must cover the exact expected scenario set of the task. Each scenario must pass. Validate the task, scenario ownership, version, run ID and size before accepting the report.

#### Scenario: SCN-VER-014-1 Passing command with missing tests

- **WHEN** Verify exits zero and skips an expected scenario
- **THEN** the task stays open and the diagnostic names the missing pass

#### Scenario: SCN-VER-014-2 Foreign result

- **WHEN** a command supplies a duplicated ID, a foreign scenario or an old run ID
- **THEN** the runner rejects the report and preserves previous evidence

#### Scenario: SCN-VER-014-3 Executable fixture

- **WHEN** a test adapter exits nonzero after a failed assertion
- **THEN** the runner refuses the reported pass even if the report lists every scenario

#### Scenario: SCN-VER-014-4 Task without a contract

- **WHEN** a legacy task runs the same command as before
- **THEN** the runner follows the existing exit code rule and writes the existing evidence shape

### Requirement: REQ-VER-015 Comparable measurements

The runner SHALL check finite samples against a declared metric, unit, workload, environment, aggregation, sample count and limit. For a relative limit require a positive, comparable baseline. Reject missing or incompatible data. Preserve the aggregate, threshold, input digests and verdict.

#### Scenario: SCN-VER-015-1 Boundary

- **WHEN** p95 equals a lower is better limit
- **THEN** the comparison passes and the evidence keeps the exact aggregate

#### Scenario: SCN-VER-015-2 Regression

- **WHEN** the median exceeds a baseline of 100 ms by 6 percent and the allowance is 5 percent
- **THEN** the task fails with the observed median and the effective limit of 105 ms

#### Scenario: SCN-VER-015-3 Wrong environment

- **WHEN** a baseline targets a different workload or machine profile
- **THEN** the runner reports incomparable and never accepts the measurement

#### Scenario: SCN-VER-015-4 No work

- **WHEN** a command returns an empty sample list, too few operations or a nonfinite sample
- **THEN** the runner reports invalid measurements and keeps the task open

### Requirement: REQ-VER-016 Evidence across retries

The runner SHALL bind results to the same inputs as Verify plus the contract, fixtures and baselines. Grouped reverify SHALL validate each task and the input snapshot before replacing any accepted result. Strict checks SHALL detect stale inputs, missing contracts and corrupt results. Keep prior evidence readable.

#### Scenario: SCN-VER-016-1 One command for two tasks

- **WHEN** one grouped run returns distinct valid results for both selected tasks
- **THEN** each task receives only its results and both keep their original close time and diff

#### Scenario: SCN-VER-016-2 Partial group failure

- **WHEN** one member lacks a result or a declared input changes during the run
- **THEN** the batch keeps every previous success record byte identical

#### Scenario: SCN-VER-016-3 Concurrent attempts

- **WHEN** two writers try to accept results from the same starting snapshot
- **THEN** at most one publishes and the other detects the conflict

#### Scenario: SCN-VER-016-4 Contract removal

- **WHEN** a task loses its contract after a recorded pass
- **THEN** strict check reports drift and the old pass cannot become a legacy pass
