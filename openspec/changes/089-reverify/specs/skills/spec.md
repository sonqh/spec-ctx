## MODIFIED Requirements

### Requirement: REQ-SKL-005 Overrides and the stale route
`specctx-run` SHALL say that it overrides the upstream `openspec-propose` skill. Its `plan` bullet holds the planning steps. It reads specs with `specctx bundle` or `specctx query` instead of `openspec show`, and it never runs the closing `/opsx:apply`. The `repair` bullet SHALL name `task reverify` and sort a failure as a regression, an obsolete Verify, or an environment fault. The packaged copy SHALL equal `skills/specctx-run/SKILL.md`.

Refs: REQ-SKL-001, REQ-SKL-002, REQ-SKL-003, REQ-LOOP-008

#### Scenario: SCN-SKL-005-1 Overrides
- **WHEN** the test reads `skills/specctx-run/SKILL.md`
- **THEN** it names `overrides`, `openspec-propose`, `openspec show`, `specctx bundle`, and `/opsx:apply`

#### Scenario: SCN-SKL-005-2 Stale route
- **WHEN** the test reads the `repair` bullet of `skills/specctx-run/SKILL.md`
- **THEN** it names `task reverify`, `regression`, `obsolete`, and `environment`, and says never to weaken a Verify

#### Scenario: SCN-SKL-005-3 Packaged copy
- **WHEN** the test decodes `skills/specctx-run/SKILL.md` from the packaged assets
- **THEN** the bytes equal the file under `skills/`
