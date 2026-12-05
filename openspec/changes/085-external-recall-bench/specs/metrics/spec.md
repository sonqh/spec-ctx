## ADDED Requirements

### Requirement: REQ-STAT-011 External label rule
`scripts/recall-labels.mjs` SHALL derive the labels of a task from its task text and the delta of its change. A requirement label is a requirement that the text names. It is also a delta requirement under ADDED, MODIFIED, or RENAMED whose header text equals one main requirement. A file label is a path that the text names, that exists, and that the scan globs make code or tests. It SHALL read no tag, evidence, index path, or commit.

Refs: ADR-014, REQ-STAT-006

#### Scenario: SCN-STAT-011-1 Labels from text and delta
- **WHEN** a task names `src/a.ts` and a missing file. Its delta has an ADDED, a MODIFIED, and a REMOVED requirement that match main requirements by header text
- **THEN** the labels hold `src/a.ts`, the two ADDED and MODIFIED requirements, and no REMOVED requirement

#### Scenario: SCN-STAT-011-2 No tag, evidence, or commit
- **WHEN** a requirement carries a code tag and an evidence file, and no task text or delta names it
- **THEN** it is not a label of the task

### Requirement: REQ-STAT-012 Reproducible external labels
`scripts/recall-external.mjs --generate` SHALL write the label file of one root from a seed, with the count of delta headers and named paths that gave no label. `--check` SHALL generate the file again and exit 2 when one byte differs or the root is not at the `commit`.

Refs: ADR-014, REQ-STAT-006

#### Scenario: SCN-STAT-012-1 Generate twice
- **WHEN** `--generate` runs twice on one root with one seed
- **THEN** the two files are byte equal and name the dropped headers and paths by count

#### Scenario: SCN-STAT-012-2 Edited label
- **WHEN** someone edits one label of a committed file by hand, or the root is at another commit
- **THEN** `--check` exits 2, names the cause, and writes no report

### Requirement: REQ-STAT-013 Archived text candidates
`scripts/recall.mjs` SHALL accept the `candidates` value `archived-text`. A candidate is a done task of an archived change that has at least one label by REQ-STAT-011. The pick SHALL read no git history. A label file with this value SHALL name a `commit`.

Refs: ADR-014, REQ-STAT-006

#### Scenario: SCN-STAT-013-1 Candidates by text
- **WHEN** a shallow clone holds done archived tasks with labels and without labels
- **THEN** `--sample` lists only the tasks with at least one label and exits 0

#### Scenario: SCN-STAT-013-2 Missing commit
- **WHEN** a label file sets `candidates` to `archived-text` and sets no `commit`
- **THEN** `--check-schema` exits 2 and names the field `commit`

### Requirement: REQ-STAT-014 External setup and runner
`scripts/recall-external.mjs --prepare` SHALL write the `scan` of the label file into `spec-ctx.toml`, run `adopt`, and build the index. Two copies of one commit SHALL get the same headers. `scripts/recall-external.sh` SHALL clone each pinned repo into a temp dir, prepare it, check the labels, and run `recall.mjs`.

Refs: ADR-014, REQ-STAT-006

#### Scenario: SCN-STAT-014-1 Same headers on two copies
- **WHEN** `--prepare` runs on two copies of one fixture commit in two temp dirs
- **THEN** the requirement headers of both trees are equal

#### Scenario: SCN-STAT-014-2 Runner help
- **WHEN** `bash scripts/recall-external.sh --help` runs
- **THEN** it prints the usage, exits 0, and starts no clone
