## MODIFIED Requirements

### Requirement: REQ-GOV-022 Recorder compare mode
Each `scripts/record-*-goldens.mjs` SHALL accept `--compare --version <v>`. It SHALL run upstream at that version and diff the result against the stored goldens, and ignore their `openspec` field. It SHALL write no file, print one line per difference, and exit 1 on a difference. `SPECCTX_UPSTREAM_CMD` SHALL replace the `npx` call in compare mode only. `--record` SHALL refuse it and keep the pin.

Refs: ADR-014, REQ-CHK-014, REQ-CLI-016, REQ-CLI-017

#### Scenario: SCN-GOV-022-1 Equal results write nothing
- **WHEN** a recorder runs `--compare --version 9.9.9` in a temp copy, and `SPECCTX_UPSTREAM_CMD` names a fake command that returns the stored result with another `openspec` field
- **THEN** it exits 0, the stored files keep their bytes, and the fake command logs the version 9.9.9

#### Scenario: SCN-GOV-022-2 A difference exits 1
- **WHEN** a recorder runs `--compare --version 9.9.9` and the fake command returns a result that differs in one case
- **THEN** it exits 1, prints one line that names the case, and writes no file. A case of the replay `known-diffs.json` gives no line. The validate set follows REQ-GOV-031

#### Scenario: SCN-GOV-022-3 Record keeps the pin
- **WHEN** the test runs each recorder with `--record` and `SPECCTX_UPSTREAM_CMD` set, and reads the four scripts
- **THEN** each run refuses and exits 2 before it starts a command. Each script holds the pinned `@fission-ai/openspec@2.2.0` for `--record`, and `--compare` takes its version only from `--version`

## ADDED Requirements

### Requirement: REQ-GOV-031 Validate known differences
The validate recorder SHALL read `tests/fixtures/validate/known-diffs.json` in compare mode. No file is no entry. A difference SHALL skip only when two things hold. Its exit and its set of `(type, id, valid)` equal the golden. An entry has its case and output sha256. Other difference lines SHALL print it. The process status SHALL be the exit. A run error, a signal, no JSON, a bad item, or an `exit` field SHALL give a line with no sha256. The run SHALL go on.

Refs: REQ-GOV-022, ADR-014

#### Scenario: SCN-GOV-031-1 An exact entry
- **WHEN** a temp copy of the recorder holds an entry with the case and the sha256 of the fake output. The fake keeps the exit and the verdicts of the golden
- **THEN** compare prints no line for that case and exits 0

#### Scenario: SCN-GOV-031-2 A changed verdict
- **WHEN** the fake output of a case flips one `valid` flag, and an entry holds the sha256 of that output
- **THEN** compare prints one line for the case and exits 1

#### Scenario: SCN-GOV-031-3 A changed message or another case
- **WHEN** the fake output changes one message of the entry case, or changes another case
- **THEN** compare prints one line with the sha256 of the new output and exits 1

#### Scenario: SCN-GOV-031-4 Run errors
- **WHEN** the fake prints no JSON, bad JSON, an item with a string `valid`, a null item, or an `exit` field, or ends on a signal
- **THEN** compare prints one line with no sha256 for the case, a line for a later changed case, and exits 1

#### Scenario: SCN-GOV-031-5 No entry file
- **WHEN** the temp copy holds no `known-diffs.json` and the fake output equals each golden
- **THEN** compare exits 0, and a changed stored `openspec` field gives no line
