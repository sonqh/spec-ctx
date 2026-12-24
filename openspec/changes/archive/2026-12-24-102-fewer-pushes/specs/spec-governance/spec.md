## ADDED Requirements

### Requirement: REQ-GOV-034 Fewer pushes
For a branch with an open pull request, `CLAUDE.md` SHALL tell an agent to push at a stop for the owner and not after each task. It SHALL also tell the agent not to push while CI runs. A push that an agent on another machine waits for is allowed.

Refs: REQ-GOV-005, REQ-VER-005, ADR-016

#### Scenario: SCN-GOV-034-1 The rule
- **WHEN** an agent reads the workflow section of `CLAUDE.md`
- **THEN** it finds both rules
