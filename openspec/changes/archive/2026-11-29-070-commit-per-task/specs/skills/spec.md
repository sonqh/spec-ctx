## ADDED Requirements

### Requirement: REQ-SKL-007 The skill commits at the stops
The `specctx-run` skill SHALL run `specctx commit plan <c>` after the human approves the plan, and `specctx commit archive <c>` after the archive steps and `handoff write`. It SHALL run no other git commit.

Refs: ADR-012, REQ-LOOP-020

#### Scenario: SCN-SKL-007-1 Skill text
- **WHEN** a test reads `skills/specctx-run/SKILL.md`
- **THEN** the plan step names `commit plan <c>`, the archive step names `commit archive <c>`, and the text holds no `git commit`
