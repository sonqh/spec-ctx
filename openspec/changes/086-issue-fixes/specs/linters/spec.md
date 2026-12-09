## ADDED Requirements

### Requirement: REQ-LINT-004 Empty input is a usage error
When `lint tells` or `lint ste` gets no file and stdin holds only whitespace, it SHALL print `specctx lint <linter>: error: no input. Name a file or pipe text.` after the usage line on stderr and exit 2. A file with no text still lints and passes.

Refs: REQ-LINT-001, REQ-CLI-002

#### Scenario: SCN-LINT-004-1 Empty stdin
- **WHEN** `lint ste` and `lint tells` run with no file and stdin from `/dev/null`
- **THEN** each exits 2, stderr holds `error: no input`, and stdout is empty

#### Scenario: SCN-LINT-004-2 Piped text still lints
- **WHEN** `lint ste` runs with no file and stdin holds `The system reads the file.`
- **THEN** it exits 0 and prints the summary line for 5 words

#### Scenario: SCN-LINT-004-3 An empty file still passes
- **WHEN** `lint ste empty.md` runs and `empty.md` has 0 bytes
- **THEN** it exits 0
