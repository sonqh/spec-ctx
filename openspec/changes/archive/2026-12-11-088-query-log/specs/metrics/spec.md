## ADDED Requirements

### Requirement: REQ-STAT-018 Labelled body loss
The recall report SHALL give `labelled_body_lost` for each repo and for each task. It counts the labelled requirements that have a header in `context <task>` where every such header ends with `| body omitted`. It SHALL give `labelled_body_lost_mean`, the mean for one task. Each one stands for a `bundle <ID>` call. A label with no header adds nothing.

Refs: REQ-STAT-008, ADR-010

#### Scenario: SCN-STAT-018-1 Count
- **WHEN** a task labels 3 requirements, and `context` prints one with a body, one with a card that ends with `| body omitted`, and no header for the third
- **THEN** `labelled_body_lost` is 1 for that task

#### Scenario: SCN-STAT-018-2 Mean
- **WHEN** two tasks have `labelled_body_lost` of 1 and 3
- **THEN** `labelled_body_lost_mean` is 2

### Requirement: REQ-STAT-019 Body budget by reason
The recall report SHALL give `bodies_by_reason` for each repo. For the classes `ref`, `delta`, and `other` it counts the headers that printed a body and the headers that lost it, summed over the tasks. A reason `ref from` is `ref`. A reason `delta of` or `delta in` is `delta`. Every other header is `other`.

Refs: REQ-STAT-016, REQ-STAT-018

#### Scenario: SCN-STAT-019-1 Classes
- **WHEN** a run prints a `ref from` header with a body, a `delta of` header that ends with `| body omitted`, and a code header with a body
- **THEN** `ref` has 1 printed and 0 lost, `delta` has 0 printed and 1 lost, and `other` has 1 printed and 0 lost

#### Scenario: SCN-STAT-019-2 Markdown
- **WHEN** the report writes its Markdown
- **THEN** it prints the three classes next to `labelled_body_lost`
