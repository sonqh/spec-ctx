## ADDED Requirements

### Requirement: REQ-CHK-019 Proposal rules
The validator SHALL read `proposal.md` of one change with the rules of OpenSpec 2.2.0. It SHALL report a missing `## Why`, a `## Why` under 50 or over 1000 characters, and a missing or empty `## What Changes`, with the OpenSpec messages. `archive` SHALL print each as a warning and not refuse, as OpenSpec does. `check` SHALL not run this rule.

Refs: REQ-CHK-017, REQ-CLI-013

#### Scenario: SCN-CHK-019-1 Proposal faults
- **WHEN** a proposal has a 10 character `## Why`, or a 1001 character one, or an empty `## What Changes`, or no `## Why`
- **THEN** the validator reports the message that OpenSpec 2.2.0 `archive` prints as a proposal warning for each. A proposal with a 50 character `## Why` and a `## What Changes` list reports none

#### Scenario: SCN-CHK-019-2 Archive warns
- **WHEN** `archive` runs on a change with a 10 character `## Why`
- **THEN** it prints the issue as a warning on stderr, archives the change, and exits 0
