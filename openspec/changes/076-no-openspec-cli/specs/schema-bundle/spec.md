## MODIFIED Requirements

### Requirement: REQ-SCH-002 Archive compatible
A change written from the bundle templates on the stock `spec-driven` schema SHALL archive with `specctx archive` and the IDs SHALL survive into `openspec/specs/`. After archive `specctx check --strict` SHALL pass on the fixture project.

#### Scenario: SCN-SCH-002-1 Round trip
- **WHEN** `specctx archive` runs on the fixture change
- **THEN** every REQ ID from the change exists once in `openspec/specs/` and `check --strict` prints `0 findings`
