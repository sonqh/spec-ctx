## ADDED Requirements

### Requirement: REQ-QRY-037 Short body for delta cards
A card with the reason `delta of` or `delta in` can lose its full body. Then `bundle`, `context`, and `task start` SHALL print a short body, when it fits and is shorter. It holds the requirement header and the first paragraph, cut at 300 code points at a space and ended with `...`. The card ends with `| body shortened`. `--json` lists the ID in `body_shortened`, and `complete` is false. Cards of other reasons never shorten.

Refs: REQ-QRY-012, REQ-QRY-019, REQ-QRY-020

#### Scenario: SCN-QRY-037-1 Short body replaces the marker
- **WHEN** a task cites no requirement, its change holds 14 delta requirements of 1200 characters each with three scenarios, and `context` runs at the default budget
- **THEN** every delta card has its full body or ends with `| body shortened` and holds its first paragraph, and no card ends with `| body omitted`

#### Scenario: SCN-QRY-037-2 No scenario text in a short body
- **WHEN** a delta card ends with `| body shortened`
- **THEN** its block holds the header and the first paragraph, and holds no `#### Scenario:` line

#### Scenario: SCN-QRY-037-3 Cut at a space
- **WHEN** the first paragraph of a delta requirement is longer than 300 code points
- **THEN** the short body ends with ` ...` after the last space inside the first 300 code points

#### Scenario: SCN-QRY-037-4 Full body wins when it fits
- **WHEN** every block fits in the budget
- **THEN** no card ends with `| body shortened`, and `body_shortened` is empty

#### Scenario: SCN-QRY-037-5 Other reasons keep the marker
- **WHEN** a requirement that the task cites has a body that does not fit
- **THEN** its card ends with `| body omitted`, and its ID is not in `body_shortened`

#### Scenario: SCN-QRY-037-6 Json fields
- **WHEN** `context <task> --json` prints a card that ends with `| body shortened`
- **THEN** `body_shortened` holds its ID, `body_omitted` does not, `complete` is false, and `blocks` lists it once

#### Scenario: SCN-QRY-037-7 Not shorter
- **WHEN** a delta requirement has one short line and no scenario, and its body does not fit
- **THEN** its card ends with `| body omitted`, and `body_shortened` does not hold it

## MODIFIED Requirements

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
