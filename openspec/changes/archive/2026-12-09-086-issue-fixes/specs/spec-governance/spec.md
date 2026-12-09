## ADDED Requirements

### Requirement: REQ-GOV-028 One error mark in the archive goldens
`scripts/record-archive-goldens.mjs` SHALL change each `✖` in the output of upstream to `×` before it records the output or compares it with the stored golden. Upstream prints either mark, by terminal. The stored goldens hold `×`.

Refs: REQ-GOV-022, ADR-014

#### Scenario: SCN-GOV-028-1 Another mark is no difference
- **WHEN** the archive recorder runs `--compare --version 9.9.9` with a fake command that prints the stored output of `bad-dest-exists` with `✖` in place of `×`
- **THEN** it exits 0 and prints no line for `bad-dest-exists`

#### Scenario: SCN-GOV-028-2 Other text still differs
- **WHEN** the fake command prints the stored output with `✖` and one other changed word
- **THEN** it exits 1 and prints `archive/bad-dest-exists: differs in output`

### Requirement: REQ-GOV-029 The reference names accepted init flags
Each flag that `docs/reference.md` names for `init` SHALL be a flag that the `init` parser accepts. A test SHALL read the section `### Fresh project` and compare each `--<flag>` in it with the flags of `init`.

Refs: REQ-CLI-001, REQ-DIST-002

#### Scenario: SCN-GOV-029-1 No rejected flag
- **WHEN** the test reads `### Fresh project` in `docs/reference.md`
- **THEN** each `--<flag>` in it is a flag of `init` or a global flag, and the section holds no `--tools` and no `--no-animation`
