## MODIFIED Requirements

### Requirement: REQ-JRN-011 IDs and counts only
A list in `q` SHALL hold only IDs of kind `req`, `scn`, or `adr`. It SHALL NOT hold a task or decision ID, because those carry the change folder name. It SHALL NOT hold a name of REQ-IDX-029, because a name carries a title. It SHALL NOT hold a code entry, a test entry, a path, a change name, a free-text query, or spec text. `q.n` counts every kind. `SPECCTX_JOURNAL=0` switches `q` off with the rest.

Refs: REQ-JRN-003, ADR-009

#### Scenario: SCN-JRN-011-1 Code and path left out
- **WHEN** `context` runs on a path, and its bundle prints code and test blocks
- **THEN** no list in `q` holds a path or a code or test entry, and `q.n` still counts them

#### Scenario: SCN-JRN-011-2 No text
- **WHEN** a run writes `q` and the test reads the line
- **THEN** every list item is a `req`, `scn`, or `adr` ID of the index, and no spec text or query word appears

#### Scenario: SCN-JRN-011-3 No change name
- **WHEN** `task start` runs for a task of the change folder `add-mfa`, and its bundle omits that task's decisions
- **THEN** no list in `q` holds a task or decision ID, and the text `add-mfa` is not in the line

#### Scenario: SCN-JRN-011-4 No name
- **WHEN** `context` runs on a name and on a task in a project with no ID, and bodies drop
- **THEN** no list in `q` holds a name, and `q.n` still counts them
