## ADDED Requirements

### Requirement: REQ-QRY-042 Retrieval without IDs
`query`, `related`, `bundle`, `context`, and `task start` SHALL read the names of REQ-IDX-029 as they read requirement IDs. A name SHALL work as an input. The card of a name SHALL have no evidence state, because no task can cite a name. `check`, `stats`, `status`, `next`, `impact`, and the gate SHALL NOT read names.

Refs: REQ-IDX-029, REQ-QRY-010, REQ-QRY-025

#### Scenario: SCN-QRY-042-1 Project that never ran adopt
- **WHEN** `context add-mfa/1.1` runs on the no-ID fixture
- **THEN** the output holds each requirement of the delta by its name, with its scenarios, and no file of the project changes

#### Scenario: SCN-QRY-042-2 Name as an input
- **WHEN** `query timeout` runs on that fixture, and then `bundle` and `related` run on the name that it prints
- **THEN** `bundle` prints the block of the requirement, and `related` prints its capability
- **AND** a name that the index lacks exits 2

#### Scenario: SCN-QRY-042-3 Nested capability
- **WHEN** the delta of a change sits in `specs/core/auth/spec.md`
- **THEN** `context` on a task of the change holds its requirements, and `related cap/core/auth` lists the main requirements of that folder

#### Scenario: SCN-QRY-042-4 Archived task
- **WHEN** an archived delta header equals one main header of its capability, and neither has an ID
- **THEN** `context` on a task of that change prints the main requirement with the reason `delta of <key>`
- **AND** the same holds for files with CRLF line ends, and for a custom `[scan] specs` folder

#### Scenario: SCN-QRY-042-5 Commands that need an ID
- **WHEN** `check`, `stats`, `status`, and `next` run on a project with no ID
- **THEN** `check` reports `missing-id` for each header, and no output holds a name

### Requirement: REQ-QRY-043 Word order for an uncited task
This rule holds for a requested task that cites no requirement of the index. `bundle`, `context`, and `task start` SHALL print the requirements of its change by the words that they share with the task line. The text from `Verify:` on does not count. A word in a title counts three times, and a rare word counts more. Equal scores keep the ID order. The main version of such a requirement goes to class 3 of REQ-QRY-012.

Refs: REQ-QRY-012, REQ-QRY-022, REQ-QRY-036

#### Scenario: SCN-QRY-043-1 Needed requirement first
- **WHEN** a change holds six requirements, the task shares words only with the last one by ID, and the budget holds one body
- **THEN** that requirement prints first with its text, and each other one keeps its card

#### Scenario: SCN-QRY-043-2 No shared word
- **WHEN** the task shares no word with a requirement of its change
- **THEN** the requirements print in the order of their IDs

#### Scenario: SCN-QRY-043-3 Cited task
- **WHEN** the task cites the first requirement and shares words with the last one
- **THEN** the requirements print in the order of their IDs

#### Scenario: SCN-QRY-043-4 Text with no spaces
- **WHEN** the task and the requirements are in Chinese or Japanese
- **THEN** the requirement that shares pairs of letters with the task prints first

#### Scenario: SCN-QRY-043-5 Pending text before main text
- **WHEN** the change modifies two requirements, and the budget holds two texts
- **THEN** both pending texts print with their bodies, and `omitted` lists both main versions

#### Scenario: SCN-QRY-043-6 This repository without its IDs
- **WHEN** a temp copy of this repository loses each ID and each citation, and `bundle` runs on a sample of its archived tasks
- **THEN** at least 95 percent of the requirements that the tasks cited have a card, and at least 70 percent have their text
- **AND** the first requirement is a cited one in at least 70 percent of the tasks

### Requirement: REQ-QRY-044 Own change first
This rule holds for a requested change that is active, and for a requested task or decision of one. `bundle`, `context`, `task start`, and `related` SHALL take each requirement and scenario that this change holds from it. The version of another active change SHALL NOT print for them. With several requested IDs, the first change that holds the requirement wins.

Refs: REQ-IDX-003, REQ-QRY-010

#### Scenario: SCN-QRY-044-1 Two changes on one requirement
- **WHEN** the changes `001-a` and `002-b` both modify REQ-TH-001, and `context 002/1.1` runs
- **THEN** the block of REQ-TH-001 holds the text and the path of `002-b`, the main version follows, and no text of `001-a` prints

#### Scenario: SCN-QRY-044-2 Related
- **WHEN** `related 001/1.1` and `related 002/1.1` run on that project
- **THEN** each output names the file of its own change for REQ-TH-001

#### Scenario: SCN-QRY-044-3 Change, decision, and two tasks
- **WHEN** `context 002`, `context 002/D1`, and `bundle 002/1.1 001/1.1` run on that project
- **THEN** each output takes REQ-TH-001 from `002-b`

#### Scenario: SCN-QRY-044-4 Removed requirement
- **WHEN** `002-b` removes REQ-TH-001 instead, and `context 002/1.1` runs
- **THEN** the output holds the main text of REQ-TH-001 and no text of `001-a`

## MODIFIED Requirements

### Requirement: REQ-QRY-036 Delta fallback
When a requested task cites no requirement that the index holds, `bundle` and `context` SHALL add the main requirements of every `.md` file under `specs/` in its change folder. A header whose ID the index holds gives that ID. Any other header gives the one main requirement of its capability with the same folded title. ADDED, MODIFIED, and both RENAMED names count. REMOVED does not. The reason is `delta of <key>`. An entry with another reason keeps it.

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

#### Scenario: SCN-QRY-036-7 Rename in an active change
- **WHEN** an active change only renames a main requirement, and a task of it cites nothing
- **THEN** `context` on the task prints the main requirement by its old name, with the reason `delta of <key>`

### Requirement: REQ-QRY-022 Uncited task label
When a requested task cites no requirement that the index holds, `bundle` and `context` SHALL print one `note:` line after the blocks of REQ-QRY-018. The line is for the first such task. It says where the blocks come from, and that the word order of REQ-QRY-043 is a guess. It asks for a `[REQ-...]` citation only when the index holds a requirement ID. The note is no block. It does not count toward the budget and is no entry of `omitted`.

Refs: REQ-QRY-016, REQ-QRY-018, REQ-QRY-043

#### Scenario: SCN-QRY-022-1 Uncited task
- **WHEN** a task line has no `[REQ-...]` citation, and `context` runs on it
- **THEN** the `note:` line with the task ID follows the task block, and the deltas and designs of its change follow it

#### Scenario: SCN-QRY-022-2 Cited task
- **WHEN** a task cites a requirement that the index holds
- **THEN** the output has no `note:` line

#### Scenario: SCN-QRY-022-3 Unknown citation
- **WHEN** a task cites only an ID that the index lacks
- **THEN** the output has the `note:` line, and `omitted` does not list it

#### Scenario: SCN-QRY-022-4 Several tasks
- **WHEN** `bundle` runs for two uncited tasks
- **THEN** the output has one `note:` line, and it names the first task

#### Scenario: SCN-QRY-022-5 Guessed order
- **WHEN** the change of the task holds two requirements with an ID
- **THEN** the line is `note: <task> cites no requirement that the index holds. The requirements of its change print in the order of the words that they share with the task. This order is a guess. Add a [REQ-...] citation.`
- **AND** with one requirement or none, the middle part is `The blocks come from its change and the paths it names.`
- **AND** in a project with no requirement ID, the last sentence is absent
