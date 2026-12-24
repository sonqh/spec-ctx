## ADDED Requirements

### Requirement: REQ-GOV-032 Lost starts in the lane tests
A worker of a lane test that loses a start SHALL wait before its next try. Each worker of one test waits a different time, and the first one does not wait. After 20 lost starts the worker SHALL stop with an error. The error gives each different reason once, with its count, on one line.

Refs: ADR-016, REQ-LOOP-033, REQ-VER-017

#### Scenario: SCN-GOV-032-1 Different waits
- **WHEN** two workers lose the same three starts
- **THEN** no wait of one worker has the length of a wait of the other one, and the first worker does not wait

#### Scenario: SCN-GOV-032-2 The worker gives up
- **WHEN** a worker loses 20 starts, 12 for one reason and 8 for another
- **THEN** it runs no more starts, and its error is one line with both reasons and the counts 12 and 8
