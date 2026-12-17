## ADDED Requirements

### Requirement: REQ-QRY-037 Links to local examples

The CLI SHALL record a link from a live requirement to a source alias, a full commit ID and a relative file. A caller supplies the absolute checkout path. The catalog SHALL contain only the pin and the link metadata. Only an explicit request may read external content.

#### Scenario: SCN-QRY-037-1 Add the same link twice

- **WHEN** a maintainer repeats a valid add
- **THEN** the second call leaves the catalog byte identical

#### Scenario: SCN-QRY-037-2 Two machines

- **WHEN** two callers bind the same alias to different local copies of the same commit
- **THEN** the rendered examples match byte for byte and contain neither root

#### Scenario: SCN-QRY-037-3 Wrong file type

- **WHEN** a path traverses a parent, names a symlink or enters a submodule
- **THEN** add exits 2 and leaves the catalog intact

#### Scenario: SCN-QRY-037-4 Default call

- **WHEN** an unrelated task runs with a catalog present
- **THEN** the ordinary context reads zero external files and matches the previous output

### Requirement: REQ-QRY-038 Pinned symbol excerpts

A symbol link SHALL pair a case sensitive label with one inclusive line range and the digest of that excerpt. Resolve the range against the pinned blob. An explicit lookup SHALL return those lines with the alias, revision, path, range, digest and usage label. Reject an ambiguous selection.

#### Scenario: SCN-QRY-038-1 Two overloads

- **WHEN** two declarations share a name and the link pins the second declaration
- **THEN** the output contains the second declaration alone

#### Scenario: SCN-QRY-038-2 Working tree edits

- **WHEN** the working copy has an edit after the pin
- **THEN** the excerpt still comes from the pinned commit

#### Scenario: SCN-QRY-038-3 Mismatched digest

- **WHEN** the recorded range or digest no longer matches the pinned bytes
- **THEN** the reference fails with a reason and the output contains no substitute code

#### Scenario: SCN-QRY-038-4 Invalid range

- **WHEN** the last line exceeds the file length or the start exceeds the end
- **THEN** add fails before any catalog write

### Requirement: REQ-QRY-039 Budget for extra context

With extra context enabled, `context` and `bundle` SHALL keep the local selection and append result summaries and external examples in that order. Count Unicode code points. Report missing cards and bodies through the current completeness fields. A direct reference lookup SHALL obey its own hard limit.

#### Scenario: SCN-QRY-039-1 Exact fit

- **WHEN** a card and its excerpt including a non BMP character fit exactly in the space left
- **THEN** the output includes both and used equals the number of code points in the blocks

#### Scenario: SCN-QRY-039-2 One character short

- **WHEN** the excerpt misses the remaining budget by one character but its card fits
- **THEN** the output keeps the card, lists its ID in body_omitted and sets complete to false

#### Scenario: SCN-QRY-039-3 No room

- **WHEN** the requested local block already exceeds the budget
- **THEN** all extra IDs occur in omitted and the requested block survives

#### Scenario: SCN-QRY-039-4 Missing checkout

- **WHEN** one requested alias lacks a binding
- **THEN** the response retains local context and reports that alias as unavailable without a path

### Requirement: REQ-QRY-040 Scenario and metric summaries

For a requested task or requirement, `--results` SHALL show the latest accepted evidence for each linked task. Include scenario IDs, measurement units, verdict, source task and freshness. The CLI SHALL mark absent, stale and damaged evidence distinctly. A query SHALL run no Verify command.

#### Scenario: SCN-QRY-040-1 Successful lookup

- **WHEN** a task recorded a passing scenario and a latency comparison
- **THEN** the summary names the scenario, observed value, limit, unit and evidence path

#### Scenario: SCN-QRY-040-2 Input edit

- **WHEN** a tracked fixture changes after a pass
- **THEN** a later lookup marks the old result stale

#### Scenario: SCN-QRY-040-3 Legacy task

- **WHEN** a task has command evidence without a result contract
- **THEN** the response shows unreported and makes no claim about scenario execution

#### Scenario: SCN-QRY-040-4 Broken evidence

- **WHEN** a stored report has an invalid field or digest
- **THEN** the card reports invalid and exposes no passing verdict
