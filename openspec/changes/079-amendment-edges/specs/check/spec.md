## ADDED Requirements

### Requirement: REQ-CHK-025 Amendment edge rules
`check` SHALL report these hard findings. `amend-cycle` is a cycle over `Amends:` or `Supersedes:`. `amend-order` is a target whose rivals, all amenders at any depth, have different ID prefixes or the same number. `amend-superseded` is an entry that both kinds of edge name. `amend-target` is a target that is not a `req` or a declared kind. A missing target is `dangling-ref`.

Refs: REQ-IDX-019, REQ-CHK-022

#### Scenario: SCN-CHK-025-1 Cycle
- **WHEN** AMD-001 amends AMD-002 and AMD-002 amends AMD-001
- **THEN** `check` reports `amend-cycle`

#### Scenario: SCN-CHK-025-2 Order unclear
- **WHEN** AMD-001 and PATCH-002 both amend FR-001
- **THEN** `check` reports `amend-order` for FR-001

#### Scenario: SCN-CHK-025-3 Amended and superseded
- **WHEN** one entry amends FR-004 and another supersedes it
- **THEN** `check` reports `amend-superseded` for FR-004

#### Scenario: SCN-CHK-025-4 Wrong target kind
- **WHEN** an `Amends:` line names a task or a decision ID
- **THEN** `check` reports `amend-target`

#### Scenario: SCN-CHK-025-5 Missing target
- **WHEN** an `Amends:` line names FR-099 and no entry holds it
- **THEN** `check` reports `dangling-ref` and no other amend rule

#### Scenario: SCN-CHK-025-6 ADR target
- **WHEN** an `Amends:` line names ADR-001
- **THEN** `check` reports `amend-target`
