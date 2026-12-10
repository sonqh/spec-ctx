## ADDED Requirements

### Requirement: REQ-STAT-016 Delta share
`scripts/recall.mjs` SHALL report `recall_without_delta`. A match counts there only when one header of the label has a reason that does not start with `delta of` or `delta in`. The text report SHALL show it with the share of the matches that depend on a delta. It SHALL also give the matches by `delta of` and by `delta in` as two counts. This holds for each repo and each kind. The label rule of REQ-STAT-011 stays unchanged.

Refs: REQ-STAT-011, REQ-STAT-015

#### Scenario: SCN-STAT-016-1 Match only by a delta
- **WHEN** a requirement label prints only with a reason that starts with `delta of` or `delta in`, and another prints with `ref from <task>`
- **THEN** `recall` counts both, and `recall_without_delta` counts only the second

#### Scenario: SCN-STAT-016-2 Share in the report
- **WHEN** the script writes the report
- **THEN** the JSON holds `recall_without_delta` and its counts for each repo and kind, and the two counts for `delta of` and `delta in`
- **AND** the text names the share of matches that depend on a delta

### Requirement: REQ-STAT-017 Query time
`scripts/recall.mjs` SHALL time `specctx query` for each labelled task. The words are the first four words of five or more letters of the task line in the index. The report SHALL print `query_p95_ms` beside `p95_ms`, with the same runs and the same method. It SHALL also report `query_recall_at_10`, the share of the requirement labels that the first 10 lines of `query <words> --kind req` show.

Refs: REQ-STAT-006, REQ-QRY-001

#### Scenario: SCN-STAT-017-1 Query p95
- **WHEN** the script writes the report for a repo with labelled tasks
- **THEN** each repo holds `query_p95_ms` as a number, the text table shows it, and the words come from the task line

#### Scenario: SCN-STAT-017-2 Query recall at 10
- **WHEN** the script writes the report for a repo whose tasks have requirement labels
- **THEN** each repo holds `query_recall_at_10` between 0 and 1, from the same four words as `query_p95_ms`, and null when no task has a requirement label

## MODIFIED Requirements

### Requirement: REQ-STAT-015 External report
`scripts/recall.mjs` SHALL print the median labels per task next to recall. For a label file with `target`, it SHALL print the gap to the target for the requirements and, without `named by` cards, for code and tests. It SHALL print `not met` when a figure is below the target. For `archived-text` it SHALL say the sample holds archived tasks only.

Refs: ADR-014, REQ-STAT-006

#### Scenario: SCN-STAT-015-1 Gap and archived note
- **WHEN** a report runs on a label file with `target` 0.9 and `archived-text`, and the delta cards give requirement recall 1.0 while `recall_without_delta` is 0.2
- **THEN** the markdown holds the median labels per task, the requirement gap -0.10 with no `not met`, `recall_without_delta` below the target, and the archived tasks only note
