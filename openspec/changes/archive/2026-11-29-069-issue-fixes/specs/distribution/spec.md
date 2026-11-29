## ADDED Requirements

### Requirement: REQ-DIST-019 Executable alias
`package.json` SHALL map both `specctx` and `spec-ctx` under `bin` to `dist/cli.js`. A command that names the package name as the executable SHALL run the CLI.

Refs: REQ-DIST-004

#### Scenario: SCN-DIST-019-1 Both names run
- **WHEN** a test reads `bin` of `package.json` and runs `node <path> --version` for each name
- **THEN** `bin` maps `specctx` and `spec-ctx` to `dist/cli.js`, and both runs print the version of `package.json` and exit 0
