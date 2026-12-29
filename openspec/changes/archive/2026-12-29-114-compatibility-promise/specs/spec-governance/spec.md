## ADDED Requirements

### Requirement: REQ-GOV-036 Compatibility promise
`docs/compatibility.md` SHALL hold the compatibility promise for the `--json` output, the exit codes, the config keys, and the `After:` line. It SHALL name the first version, the commands that the promise covers, and the commands that it leaves out. It SHALL say which changes a 1.x release can make, and how a client reads the version. The reference SHALL link to it.

Refs: ADR-016, REQ-CLI-002

#### Scenario: SCN-GOV-036-1 The page and the record agree
- **WHEN** a reader opens `docs/compatibility.md`
- **THEN** its tables name each command and each config key of the record and no other, and the version 1.0.0

#### Scenario: SCN-GOV-036-2 A link
- **WHEN** a reader opens `docs/reference.md`
- **THEN** it links to `docs/compatibility.md`

### Requirement: REQ-GOV-037 Compatibility record
`tests/fixtures/compatibility/record.json` SHALL list what the promise covers. For each covered command it holds the flags, the exit codes, and the JSON fields with their types. It also holds the actions of `next`, the rules of `check`, the config keys with their defaults, and the forms of the `After:` line. A test SHALL compare the record with the CLI. A removal and an addition both fail until the record changes.

Refs: ADR-016, REQ-GOV-036

#### Scenario: SCN-GOV-037-1 JSON fields
- **WHEN** the test runs each covered command on sample projects
- **THEN** each printed field and its type is in the record. Each object holds the fields that the record does not mark as optional. The runs print each recorded field at least once

#### Scenario: SCN-GOV-037-2 Flags and exit codes
- **WHEN** the test reads the flags and the help page of each command
- **THEN** a covered command has the recorded flags and exit codes. Each other command is in the list that the promise leaves out

#### Scenario: SCN-GOV-037-3 Actions and rules
- **WHEN** the test reads the actions of `next` and the rules of `check`
- **THEN** both equal the record, and a new action or a new hard rule fails the test

#### Scenario: SCN-GOV-037-4 Config keys
- **WHEN** the test loads a config file that sets each recorded key to a value other than its default
- **THEN** the config holds each value, and an empty file gives the recorded defaults

#### Scenario: SCN-GOV-037-5 After lines
- **WHEN** the test reads each recorded `After:` line
- **THEN** a valid form gives the recorded items, and an invalid form gives none
