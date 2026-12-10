## MODIFIED Requirements

### Requirement: REQ-QRY-001 query
`specctx query <term...>` SHALL return canonical entries that match every term in `id`, `title`, or `text`, case-insensitive. REQ-QRY-033 sets the order. REQ-QRY-034 sets the fallback and `--exact`. Output: one untruncated line per hit, `id  kind  status  file:line  title`. Flags: `--kind` (any case), `--change`, `--all` (every copy), `--limit N` (default 20), `--exact`, `--json`. No term with `--change` SHALL list every entry of that change. No term without it is a usage error.

Refs: ADR-003

#### Scenario: SCN-QRY-001-1 Two terms
- **WHEN** `specctx query push main` runs on the parity fixture
- **THEN** every hit contains both terms and no hit lacks one

#### Scenario: SCN-QRY-001-2 No duplicates
- **WHEN** `specctx query revert` runs without `--all`
- **THEN** each ID appears once

#### Scenario: SCN-QRY-001-3 Ranking
- **WHEN** `specctx query APPLY-007` runs
- **THEN** `REQ-APPLY-007` is the first line

#### Scenario: SCN-QRY-001-4 Kind in upper case
- **WHEN** `specctx query revert --kind REQ` runs on the parity fixture
- **THEN** the output equals the output of `specctx query revert --kind req` and is not empty

#### Scenario: SCN-QRY-001-5 A change with no term
- **WHEN** `specctx query --change add-mfa --kind req` runs on the no-ID fixture after `adopt`
- **THEN** it lists every canonical requirement of `add-mfa`, one per line, sorted by ID, and `specctx query --kind req` with no term and no `--change` exits 2 with `query needs at least one term`

## ADDED Requirements

### Requirement: REQ-QRY-033 Ranked query
`specctx query` SHALL rank the entries that hold every term with BM25 in plain TypeScript. It uses k1 1.2 and b 0.75. The weights 3 for `id`, 2 for `title`, and 1 for `text` boost the term count. The length is the weighted length of `id` and `title`. Inverse frequency counts the entries that pass `--kind`, `--change`, and `--all`. A repeated term counts once. Scores round to 9 places. Ties sort by `id`, `file`, and `line`.

Refs: REQ-QRY-001, ADR-003, ADR-007

#### Scenario: SCN-QRY-033-1 Repeats rank
- **WHEN** `specctx query alpha` runs and entry B holds `alpha` three times in its text and entry A holds it once, with an `id` of B that sorts after A
- **THEN** B is the first line, because the term count raises the score

#### Scenario: SCN-QRY-033-2 Boosts stay
- **WHEN** one entry holds the term in its `id` and another holds it only in its `text`
- **THEN** the entry with the `id` hit ranks first

#### Scenario: SCN-QRY-033-3 Same order every run
- **WHEN** two entries get the same rounded score and the query runs twice
- **THEN** both runs print the same lines, and the two entries sort by `id`

### Requirement: REQ-QRY-034 OR fallback
When no entry holds every term, `specctx query` SHALL return the entries that hold at least one term, ranked as in REQ-QRY-033. It SHALL print `note: no entry holds every term. These entries hold some of them.` on stderr and exit 0. Stdout keeps one line for each hit, and `--json` keeps its array. A query with no term has no fallback. `--exact` turns the fallback and BM25 off. It scores 3 per term in `id`, 2 in `title`, 1 in `text`, highest first, ties by `id`.

Refs: REQ-QRY-001, REQ-QRY-033

#### Scenario: SCN-QRY-034-1 OR fallback
- **WHEN** `specctx query alpha zzzz` runs and no entry holds `zzzz` but entries hold `alpha`
- **THEN** stdout lists the entries that hold `alpha`, stderr is the `note:` line, and the exit code is 0

#### Scenario: SCN-QRY-034-2 No note when AND finds entries
- **WHEN** `specctx query push main` runs and an entry holds both terms, with and without `--json`
- **THEN** stderr is empty, and `--json` prints an array of entries

#### Scenario: SCN-QRY-034-3 Exact keeps the old rule
- **WHEN** `specctx query alpha zzzz --exact` runs, and `specctx query push main --exact` runs on the parity fixture
- **THEN** the first prints no line and no note, and the second prints the order of the score 3, 2, 1 with ties by `id`

### Requirement: REQ-QRY-035 Free text in context
When the one input of `specctx context` fails with `no such file` and holds a space or neither `/` nor `.`, it SHALL exit 2. It SHALL print that error and then `to search by words, run: <run> query <words>` on stderr. An unknown ID gets no such line. With several inputs and none ID-shaped, the usage error carries it. The words are shell-quoted, so the line pastes as is.

Refs: REQ-QRY-015, REQ-QRY-005

#### Scenario: SCN-QRY-035-1 One quoted text
- **WHEN** `specctx context "how does login work"` runs and nothing resolves
- **THEN** it exits 2, stdout is empty, and stderr has `no such file: how does login work` and `to search by words, run: specctx query how does login work`

#### Scenario: SCN-QRY-035-2 Several words
- **WHEN** `specctx context how does login work` runs, and `specctx context` runs with two IDs
- **THEN** both exit 2 with the usage error, the first adds the `to search by words` line, and the second does not

#### Scenario: SCN-QRY-035-3 Other bad inputs
- **WHEN** `specctx context src/missing.ts` runs, and `specctx context REQ-NOPE-001` runs
- **THEN** both exit 2 and neither prints the `to search by words` line, because the second is an unknown ID

#### Scenario: SCN-QRY-035-4 Quoting
- **WHEN** `specctx context "don't use $HOME"` runs and nothing resolves
- **THEN** the pointer line holds `query 'don'\''t' use '$HOME'`, which a shell runs as written

### Requirement: REQ-QRY-036 Delta fallback
When a requested task cites no requirement that the index holds, `bundle` and `context` SHALL add the main requirements of every `.md` file under `specs/` in its change folder. A header whose ID the index holds gives that ID. Any other header gives the one main requirement of the same capability with the same folded title. ADDED, MODIFIED, and RENAMED TO count. REMOVED does not. The reason is `delta of <key>`. An entry with another reason keeps it.

Refs: REQ-QRY-009, REQ-QRY-016, REQ-QRY-022

#### Scenario: SCN-QRY-036-1 Archived delta with no ID
- **WHEN** an adopted repo holds an archived task with no citation
- **AND** its archived delta has an ADDED header with no ID, equal to a main header of the same capability after folding
- **THEN** `context` on the task prints that main requirement with the reason `delta of <key>`

#### Scenario: SCN-QRY-036-2 Rules of the match
- **WHEN** a header equals two main headers of its capability, or one in another capability only
- **AND** another header sits under REMOVED, and a third is the TO name of a RENAMED entry
- **THEN** the first two give no card, the REMOVED header gives none, and the TO name resolves by its folded title

#### Scenario: SCN-QRY-036-3 Cited task
- **WHEN** a task cites a requirement that the index holds
- **THEN** its output has no `delta of` reason

#### Scenario: SCN-QRY-036-4 Another reason wins
- **WHEN** a delta header holds an ID that the walk already reached with `delta in change of <task>`
- **THEN** the card keeps that reason, and the ID prints once

#### Scenario: SCN-QRY-036-5 Same rule as the bench
- **WHEN** `context` runs on each archived task of `tests/fixtures/recall-external` after `adopt`, for the tasks that cite no indexed requirement
- **THEN** the requirements with a `delta of` or `delta in change of` reason equal the delta labels of `scripts/recall-labels.mjs`, less the IDs that the task text names

#### Scenario: SCN-QRY-036-6 Unknown header ID
- **WHEN** a delta header holds an ID that the index lacks, and its folded title equals one main header of the capability
- **THEN** the task prints that main requirement with the reason `delta of <key>`
