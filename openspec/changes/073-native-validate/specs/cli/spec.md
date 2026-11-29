## ADDED Requirements

### Requirement: REQ-CLI-012 validate command
`specctx validate [<id>] [--strict] [--json]` SHALL run the native validator on every main spec and every active change, or on the one item named by `<id>`. It SHALL print one `ok` or `fail` line per item with its issues, and exit 1 when an item is not valid. `--json` SHALL print `items`, `summary`, and `version` as OpenSpec does, with no `durationMs`. It SHALL start no other process.

Refs: REQ-CHK-014, REQ-CHK-015, REQ-CHK-016, REQ-CHK-017

#### Scenario: SCN-CLI-012-1 Whole repo
- **WHEN** `specctx validate --strict` runs on this repository
- **THEN** it prints one `ok` line per item, prints `Totals`, and exits 0

#### Scenario: SCN-CLI-012-2 One item and the JSON shape
- **WHEN** `specctx validate <change> --strict --json` runs on an invalid change
- **THEN** stdout is one JSON object with `items`, `summary`, and `version`, the item has `valid` false, and the exit code is 1

#### Scenario: SCN-CLI-012-3 Unknown id
- **WHEN** `specctx validate nope` runs and no spec or change has that id
- **THEN** it exits 2 and names the missing id

#### Scenario: SCN-CLI-012-4 No OpenSpec start
- **WHEN** `validate` runs with `SPECCTX_OPENSPEC` set to a script that writes a file
- **THEN** the script does not run

## MODIFIED Requirements
