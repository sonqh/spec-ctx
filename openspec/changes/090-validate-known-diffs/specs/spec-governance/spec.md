## ADDED Requirements

### Requirement: REQ-GOV-031 Validate known differences
The validate recorder SHALL read `tests/fixtures/validate/known-diffs.json` in compare mode. A missing file is empty. A difference SHALL give no line only when two things hold. Its exit and its set of `(type, id, valid)` equal the golden. An entry has its case and output sha256. Any other difference line SHALL print that sha256. A run error, no stdout, or bad JSON SHALL give a line with no sha256, and no entry SHALL match it.

Refs: REQ-GOV-022, ADR-014

#### Scenario: SCN-GOV-031-1 An exact entry
- **WHEN** a temp copy of the recorder holds an entry with the case and the sha256 of the fake output. The fake keeps the exit and the verdicts of the golden
- **THEN** compare prints no line for that case and exits 0

#### Scenario: SCN-GOV-031-2 A changed verdict
- **WHEN** the fake output of a case flips one `valid` flag, and an entry holds the sha256 of that output
- **THEN** compare prints one line for the case and exits 1

#### Scenario: SCN-GOV-031-3 A changed message or another case
- **WHEN** the fake output changes one message of the entry case, or changes another case
- **THEN** compare prints one line with the sha256 of the new output and exits 1

#### Scenario: SCN-GOV-031-4 Run errors
- **WHEN** the fake prints no JSON, prints bad JSON, or prints nothing
- **THEN** compare prints one line with no sha256 for the case and exits 1

#### Scenario: SCN-GOV-031-5 No entry file
- **WHEN** the temp copy holds no `known-diffs.json` and the fake output equals each golden
- **THEN** compare exits 0, and a changed stored `openspec` field gives no line
