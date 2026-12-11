## ADDED Requirements

### Requirement: REQ-STAT-020 Shortened bodies
The recall report SHALL give `labelled_body_short` for each repo, summed over its tasks. It SHALL give `labelled_body_short_mean`, the mean for one task. `labelled_body_short` counts the labelled requirements whose every header ends with `| body shortened` or `| body omitted`, with at least one `| body shortened`. Such a requirement is not in `labelled_body_lost`.

Refs: REQ-STAT-018, REQ-QRY-037

#### Scenario: SCN-STAT-020-1 Count
- **WHEN** a task labels 4 requirements. `context` prints one with a body, one with a card that ends with `| body shortened`, and one with a card that ends with `| body omitted`
- **AND** it prints no header for the fourth
- **THEN** `labelled_body_short` is 1 and `labelled_body_lost` is 1 for the repo

#### Scenario: SCN-STAT-020-2 Mean
- **WHEN** two tasks have 1 and 4 labelled requirements with a short body
- **THEN** `labelled_body_short_mean` is 2.5

## MODIFIED Requirements

### Requirement: REQ-STAT-019 Body budget by reason
The recall report SHALL give `bodies_by_reason` for each repo. For the classes `ref`, `delta`, and `other` it counts the headers that printed a body and the headers that lost it. It counts the headers that end with `| body shortened` as `short`. All counts are sums over the tasks. A reason `ref from` is `ref`. A reason `delta of` or `delta in` is `delta`. Every other header is `other`.

Refs: REQ-STAT-016, REQ-STAT-018

#### Scenario: SCN-STAT-019-1 Classes
- **WHEN** a run prints a `ref from` header with a body, a `delta of` header that ends with `| body omitted`, and a code header with a body
- **THEN** `ref` has 1 printed and 0 lost, `delta` has 0 printed and 1 lost, and `other` has 1 printed and 0 lost

#### Scenario: SCN-STAT-019-2 Markdown
- **WHEN** the report writes its Markdown
- **THEN** it prints the three classes next to `labelled_body_lost`

#### Scenario: SCN-STAT-019-3 Shortened header
- **WHEN** a run prints a `delta of` header that ends with `| body shortened`
- **THEN** `delta` has 1 short, 0 printed, and 0 lost
