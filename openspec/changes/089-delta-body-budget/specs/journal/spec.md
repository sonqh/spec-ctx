## MODIFIED Requirements

### Requirement: REQ-JRN-009 Query record
A `context` run and a `task start` run SHALL add the key `q` to their line. `q.ask` lists the asked inputs that are index IDs. `q.omit` lists the IDs whose card ends with `| body omitted` or `| body shortened`. `q.n` holds the counts `ask`, `body` (IDs printed with a full body), and `omit`, even when a count is 0. A run with a non-zero exit adds no `q`. `v` stays 1. A line with no `q` stays valid.

Refs: REQ-JRN-001, ADR-010

#### Scenario: SCN-JRN-009-1 Context line
- **WHEN** `context` runs on a task whose bundle prints two bodies and one card that ends with `| body omitted`
- **THEN** the line has `q.omit` with one ID, no `q.body`, and `q.n` with `ask` 1, `body` 2, and `omit` 1

#### Scenario: SCN-JRN-009-2 Old line
- **WHEN** `report` reads a line with `v` of 1 and no `q`
- **THEN** it counts the line in every older section and adds nothing to the query log

#### Scenario: SCN-JRN-009-3 Failed run
- **WHEN** `context` exits 2 on an unknown input
- **THEN** its line has no `q`

#### Scenario: SCN-JRN-009-4 Shortened card
- **WHEN** `context` runs on a task whose bundle prints one full body and one card that ends with `| body shortened`
- **THEN** `q.omit` holds the ID of the short card, `q.n.body` is 1, and `q.n.omit` is 1
