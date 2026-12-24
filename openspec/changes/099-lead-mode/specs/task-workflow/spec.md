## ADDED Requirements

### Requirement: REQ-TASK-024 Warn on files that the lane does not name
While another open lane can run beside the lane of the task, `task done` SHALL print one stderr line. It lists the changed files that the own lane does not name. Two lanes can run side by side when neither waits for the other, directly or through other lanes. The changed files are the diff of the evidence. The line SHALL name each open lane that names the file. The exit code SHALL stay 0. `--json` SHALL print no such line.

Refs: ADR-016, REQ-LOOP-030, REQ-TASK-010

#### Scenario: SCN-TASK-024-1 A file with no name
- **WHEN** a task of lane 2 changes `src/a.ts` and `src/b.ts`, its lane names only `src/a.ts`, and lane 3 is open with `After: 1`
- **THEN** stderr has one line that names `src/b.ts` and not `src/a.ts`. It says to tell the lead or the user, and to change nothing. The exit code is 0. A `--manual` close prints it too

#### Scenario: SCN-TASK-024-2 A file of another lane
- **WHEN** lane 3 is open and names `src/b.ts`
- **THEN** the line also says that lane 3 names it

#### Scenario: SCN-TASK-024-3 Named by the lane
- **WHEN** another task of lane 2 names `src/b.ts`, or a task names its folder `src/`
- **THEN** stderr has no such line

#### Scenario: SCN-TASK-024-4 Quiet
- **WHEN** an order keeps this lane apart from each other open lane, or the lane names no file. Also when the task has no diff base, or `--json` runs
- **THEN** stderr has no such line

#### Scenario: SCN-TASK-024-5 A merge during the task
- **WHEN** somebody merges lane 1 while a task of lane 2 runs, and lane 1 names `src/one.ts`
- **THEN** the line does not name `src/one.ts`, because a lane that is closed here names it. When an open lane that can run beside lane 2 also names it, the line does name it

#### Scenario: SCN-TASK-024-6 Commit off
- **WHEN** `[loop] commit` is `"off"` and the rest is as in SCN-TASK-024-1
- **THEN** stderr has the line

#### Scenario: SCN-TASK-024-7 The change folder
- **WHEN** the task changes `design.md` or a delta spec of its change
- **THEN** the line does not name it
