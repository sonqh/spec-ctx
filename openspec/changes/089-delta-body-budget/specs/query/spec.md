## ADDED Requirements

### Requirement: REQ-QRY-037 Short body for delta cards
A class 2 requirement card with the reason `delta of` or `delta in` can lose its body. Then `bundle`, `context`, and `task start` SHALL print a short body, when it fits and is shorter. It holds the header and the first paragraph, cut at 300 code points at a space and ended with `...`. The card ends with `| body shortened`. The body of a `main version of` block fills after it. Other cards never shorten.

Refs: REQ-QRY-012, REQ-QRY-019, REQ-QRY-020

#### Scenario: SCN-QRY-037-1 Short body replaces the marker
- **WHEN** a task cites no requirement, its change holds 14 delta requirements of 1200 characters each with three scenarios, and `context` runs at the default budget
- **THEN** every delta card has its full body or ends with `| body shortened` and holds its first paragraph, and no card ends with `| body omitted`

#### Scenario: SCN-QRY-037-2 No scenario text in a short body
- **WHEN** a delta card ends with `| body shortened`
- **THEN** its block holds the header and the first paragraph, and holds no `#### Scenario:` line

#### Scenario: SCN-QRY-037-3 Cut at a space
- **WHEN** the first paragraph of a delta requirement is longer than 300 code points, and an astral character sits at the cut
- **THEN** the short body ends with ` ...` after the last space inside 300 code points. The count is by code point, so no character splits

#### Scenario: SCN-QRY-037-4 Full body wins when it fits
- **WHEN** every block fits in the budget
- **THEN** no card ends with `| body shortened`, and `body_shortened` is empty

#### Scenario: SCN-QRY-037-5 Other reasons keep the marker
- **WHEN** a requirement that the task cites has a body that does not fit
- **THEN** its card ends with `| body omitted`, and its ID is not in `body_shortened`

#### Scenario: SCN-QRY-037-6 Json fields
- **WHEN** `context <task> --json` prints a delta card that ends with `| body shortened`
- **THEN** `body_shortened` holds its ID, `complete` is false, and `blocks` lists the block once. An ID is in both lists when its delta block has a short body and its `main version of` block ends with `| body omitted`.

#### Scenario: SCN-QRY-037-7 Not shorter
- **WHEN** a delta requirement has one short line and no scenario, and its body does not fit
- **THEN** its card ends with `| body omitted`, and `body_shortened` does not hold it

#### Scenario: SCN-QRY-037-8 Modified requirement
- **WHEN** a task cites nothing, its change MODIFIES a main requirement, and both bodies do not fit
- **THEN** the delta card ends with `| body shortened`, and the `main version of` block does not print its full body before the short body of the delta

#### Scenario: SCN-QRY-037-9 Depth 2 and other classes
- **WHEN** a `delta in` block sits at depth 2, or a task, decision, code, or test card loses its body
- **THEN** no such card ends with `| body shortened`

#### Scenario: SCN-QRY-037-10 Edge paragraphs
- **WHEN** a first paragraph is at most 300 code points, or has no space inside 300, or opens a code fence
- **THEN** the first has no ` ...`, the second is cut hard at 300 with ` ...`, and the third has no short body

## MODIFIED Requirements

### Requirement: REQ-QRY-019 Completeness fields
`bundle --json` and `context --json` SHALL print `text`, `omitted`, `body_omitted`, `body_shortened`, `chars`, `budget`, and `complete`. `chars` counts the code points of `text`. `body_omitted` and `body_shortened` list the IDs with each marker. `complete` is true only when all three lists are empty. A named path with no card is in `omitted`. `--block` sets `budget` null, `complete` true, and all lists empty. `task start --json` holds them in `bundle`.

Refs: REQ-QRY-003, REQ-QRY-015, REQ-QRY-018

#### Scenario: SCN-QRY-019-1 Fields
- **WHEN** `bundle REQ-TH-001 --json` runs three times. The first budget drops a block. The second fits all blocks. The third run is on a lone requirement that is longer than the budget.
- **THEN** in each run `chars` equals the code point length of `text` and `budget` equals the flag. `complete` is false in the first run, true in the second, and true in the third, where `chars` is greater than `budget`.

#### Scenario: SCN-QRY-019-2 Block mode
- **WHEN** `bundle REQ-TH-001 --block --json` runs
- **THEN** `budget` is null, `complete` is true, `omitted`, `body_omitted`, and `body_shortened` are empty, and `chars` equals the code point length of `text`

#### Scenario: SCN-QRY-019-3 Task start
- **WHEN** `task start <task> --json` runs
- **THEN** its `bundle` object holds `chars`, `budget`, and `complete` with the same rules


### Requirement: REQ-QRY-020 Cards before bodies
`bundle`, `context`, and `task start` SHALL print the card of each entry of class 0, 1, and 2 before the body of any block that is not requested. The card is a line that starts `-- <id> | <file>:<line> | <status> | <reason>`. An entry whose body does not fit keeps its card, which then ends with `| body omitted`, or with `| body shortened` under REQ-QRY-037. A card that does not fit goes to `truncated:`. The print order does not change.

Refs: REQ-QRY-003, REQ-QRY-012, REQ-QRY-018

#### Scenario: SCN-QRY-020-1 Cards survive long bodies
- **WHEN** a task cites 5 requirements whose bodies fill the budget, and they have 3 code lines and 2 test lines
- **THEN** all 5 code and test lines print, and every cited requirement has its card

#### Scenario: SCN-QRY-020-2 Body omitted marker
- **WHEN** the body of a depth 1 requirement does not fit
- **THEN** its card ends with `| body omitted`, its body is absent, and its ID is not in `omitted`

#### Scenario: SCN-QRY-020-3 Many deltas
- **WHEN** the change of a task holds 14 delta requirements that cannot all fit at the default budget
- **THEN** the output holds 14 delta cards, and the trailer names none of them

#### Scenario: SCN-QRY-020-4 Card lost
- **WHEN** `context` runs with `--budget 0` on a task with depth 1 entries
- **THEN** the task block prints, the trailer names the depth 1 entries, and no card ends with the marker

#### Scenario: SCN-QRY-020-5 Everything fits
- **WHEN** every block fits in the budget
- **THEN** no card ends with the marker, and the output has no `truncated:` line
