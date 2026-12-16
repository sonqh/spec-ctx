## MODIFIED Requirements

### Requirement: REQ-GOV-022 Recorder compare mode
Each `scripts/record-*-goldens.mjs` SHALL accept `--compare --version <v>`. It SHALL diff upstream at that version against the goldens. It SHALL write nothing and exit 1 with a line per difference. A case in `known-diffs.json` SHALL give no line. A validate entry SHALL match by case, exit, and output sha256, and each validate line prints it. `SPECCTX_UPSTREAM_CMD` SHALL replace `npx` only in compare mode. `--record` SHALL refuse it.

Refs: ADR-014, REQ-CHK-014, REQ-CLI-016, REQ-CLI-017

#### Scenario: SCN-GOV-022-1 Equal results write nothing
- **WHEN** a recorder runs `--compare --version 9.9.9` in a temp copy, and `SPECCTX_UPSTREAM_CMD` names a fake command that returns the stored result with another `openspec` field
- **THEN** it exits 0, the stored files keep their bytes, and the fake command logs the version 9.9.9

#### Scenario: SCN-GOV-022-2 A difference exits 1
- **WHEN** a recorder runs `--compare --version 9.9.9` and the fake command returns a result that differs in one case
- **THEN** it exits 1, prints one line that names the case, and writes no file.

#### Scenario: SCN-GOV-022-3 Record keeps the pin
- **WHEN** the test runs each recorder with `--record` and `SPECCTX_UPSTREAM_CMD` set, and reads the four scripts
- **THEN** each run refuses and exits 2 before it starts a command. Each script holds the pinned `@fission-ai/openspec@2.2.0` for `--record`, and `--compare` takes its version only from `--version`

#### Scenario: SCN-GOV-022-4 A known difference in the validate set
- **WHEN** a temp copy of the recorder holds a validate `known-diffs.json` entry for the fake output. The entry has the case, the exit, and the sha256 of the UTF-8 of `JSON.stringify` of that output. A second run changes the output
- **THEN** the first run prints no line for the case, and the second prints one line with the new sha256 and exits 1
