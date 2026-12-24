## ADDED Requirements

### Requirement: REQ-QRY-041 Direct only context
For a task, `context --direct-only` SHALL print only the task and the indexed requirements that its line cites. It selects them before the budget of REQ-QRY-012. Each requirement prints once. The active change of the task comes first, then the main spec, then the canonical copy. A note SHALL name the cited IDs that the index lacks, else say that the task cites no requirement. With an input that is no task, or with `--depth`, it SHALL exit 2.

Refs: REQ-QRY-015, REQ-QRY-022

#### Scenario: SCN-QRY-041-1 Cited requirement only
- **WHEN** a change adds two requirements, a task cites the second, and `context` runs on it with `--direct-only --budget 800`
- **THEN** the output holds the task and the second requirement with its scenario
- **AND** it holds no card for the first requirement, a code line, a test line, a decision, or a named file

#### Scenario: SCN-QRY-041-2 Text and JSON
- **WHEN** `context` runs on that task with `--direct-only`, as text and with `--json`
- **THEN** `blocks` lists the IDs of the provenance lines of the text in the same order, and `complete` is true

#### Scenario: SCN-QRY-041-3 A smaller budget
- **WHEN** the budget holds the card of the cited requirement and not its body
- **THEN** the card ends with `| body omitted`, `complete` is false, and no list names an uncited requirement
- **AND** at a budget that holds no card, the `truncated:` line names the cited requirement alone

#### Scenario: SCN-QRY-041-4 A task with no citation
- **WHEN** a task cites no requirement, its change holds deltas, and `context` runs on it with `--direct-only`
- **THEN** the output holds the task block and no other block
- **AND** the line is `note: <task> cites no requirement that the index holds. With --direct-only, only the task prints. Add a [REQ-...] citation.`

#### Scenario: SCN-QRY-041-5 One version
- **WHEN** a task of an active change cites a requirement that the change modifies
- **THEN** the output holds the block of the change and no block from the main spec
- **AND** an archived task with the same citation gets the block from the main spec
- **AND** with the same task number in an active and an archived change, the active task and its change count

#### Scenario: SCN-QRY-041-6 Refused runs
- **WHEN** `context` runs with `--direct-only` on a requirement, a file, and a change, and then on a task with `--depth 0`
- **THEN** each run exits 2, names `--direct-only` on stderr, and prints no block

#### Scenario: SCN-QRY-041-7 A cited ID that the index lacks
- **WHEN** a task cites requirement IDs that the index lacks, with or with no indexed one, and `context` runs with `--direct-only`
- **THEN** one line after the task block names each missing ID: `note: <task> cites <IDs>, which the index does not hold. Run <cli> check --strict.`
- **AND** the output has no other `note:` line, `omitted` is empty, and `complete` is true when the selected blocks fit

## MODIFIED Requirements

### Requirement: REQ-QRY-015 Context command
`specctx context <input>` SHALL answer what an agent needs before it edits. The input is one task, ID, file, or change, resolved as `bundle` resolves it. Without `--direct-only`, the output SHALL equal the output of `bundle` for that input. `context` SHALL use the walk of REQ-QRY-002 and the budget of REQ-QRY-012. It takes `--budget`, `--depth`, `--direct-only`, and `--json`. No input, or more than one, exits 2.

Refs: REQ-QRY-003, REQ-QRY-005, REQ-QRY-011, REQ-QRY-012

#### Scenario: SCN-QRY-015-1 Four kinds of input
- **WHEN** `context` runs on a task, a requirement, a file, and a change in turn
- **THEN** each output equals the output of `bundle` for the same input, and `--json` has the same `text`, `omitted`, `chars`, `budget`, and `complete`

#### Scenario: SCN-QRY-015-2 One input only
- **WHEN** `context` runs with no input, and then with two inputs
- **THEN** both runs exit 2 and print a usage line, and neither prints a block

#### Scenario: SCN-QRY-015-3 Unknown input
- **WHEN** `context REQ-NOPE-001` runs and no such ID or file exists
- **THEN** it exits 2 and stderr names the input, as `bundle` does
