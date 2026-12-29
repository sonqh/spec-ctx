## MODIFIED Requirements

### Requirement: REQ-QRY-042 Retrieval without IDs
`query`, `related`, `bundle`, `context`, and `task start` SHALL read the names of REQ-IDX-029 as they read requirement IDs. A name SHALL work as an input. The card of a name SHALL have no evidence state, because no task can cite a name. `check`, `status`, `next`, `impact`, and the gate SHALL NOT read names.

Refs: REQ-IDX-029, REQ-QRY-010, REQ-QRY-025

#### Scenario: SCN-QRY-042-1 Project that never ran adopt
- **WHEN** `context add-mfa/1.1` runs on the no-ID fixture
- **THEN** the output holds each requirement of the delta by its name, with its scenarios, and no file of the project changes

#### Scenario: SCN-QRY-042-2 Name as an input
- **WHEN** `query timeout` runs on that fixture, and then `bundle` and `related` run on the name that it prints
- **THEN** `bundle` prints the block of the requirement, and `related` prints its capability
- **AND** a name that the index lacks exits 2

#### Scenario: SCN-QRY-042-3 Nested capability
- **WHEN** the delta of a change sits in `specs/core/auth/spec.md`
- **THEN** `context` on a task of the change holds its requirements, and `related cap/core/auth` lists the main requirements of that folder

#### Scenario: SCN-QRY-042-4 Archived task
- **WHEN** an archived delta header equals one main header of its capability, and neither has an ID
- **THEN** `context` on a task of that change prints the main requirement with the reason `delta of <key>`
- **AND** the same holds for files with CRLF line ends, and for a custom `[scan] specs` folder

#### Scenario: SCN-QRY-042-5 Commands that need an ID
- **WHEN** `check`, `status`, and `next` run on a project with no ID
- **THEN** `check` reports `missing-id` for each header, and no output holds a name
