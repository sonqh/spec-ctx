## MODIFIED Requirements

### Requirement: REQ-GOV-006 README order
`README.md` SHALL open with the title, a tagline of at most 25 words that names IDs, and an audience line. Then, in order: `## What OpenSpec is`, one paragraph. `## Try it in two minutes`. `## Try it on your own repo`. `## What spec-ctx adds`, a table whose last row is the Verify gate. `## How it finds the context` with a Mermaid graph. `## See it work`, six `### <n>.` sub headings, each with an SVG clip. `## The optional loop skill`. No metric before `## Measured`.

Refs: REQ-GOV-003

#### Scenario: SCN-GOV-006-1 First screen
- **WHEN** a reader opens `README.md`
- **THEN** line 3 has at most 25 words and contains `IDs`, and the headers `## What OpenSpec is`, `## Try it in two minutes`, `## Try it on your own repo`, `## What spec-ctx adds`, `## How it finds the context`, `## See it work`, `## The optional loop skill` appear in that order

#### Scenario: SCN-GOV-006-2 Maintainer content moved
- **WHEN** `grep -c "^## Develop" README.md` runs
- **THEN** it prints 0 and `docs/CONTRIBUTING.md` has that section

#### Scenario: SCN-GOV-006-3 Current ratio
- **WHEN** the test reads `## Measured` and lists `docs/metrics/`
- **THEN** the section cites the newest metrics file by name, and no line before `## Measured` matches `docs/metrics/`

#### Scenario: SCN-GOV-006-4 Graph and life cycle
- **WHEN** the test reads `## How it finds the context` and `## The optional loop skill`
- **THEN** the first holds a fenced `mermaid` block that names `REQ-UA-004` and `Covers`, and the second names `specctx-bootstrap`, `specctx-next`, `specctx-done`, and `handoff write`

#### Scenario: SCN-GOV-006-5 Six clips
- **WHEN** the test reads `## See it work`
- **THEN** it holds `### 1.` to `### 6.` in order, each followed within 4 lines by an image link to `docs/demo/clips/<n>-*.svg`

### Requirement: REQ-GOV-012 README try-it block
The README SHALL hold `## Try it in two minutes` right after `## What OpenSpec is`. Its bash block sits between `<!-- try:begin -->` and `<!-- try:end -->`, uses `npx -y spec-ctx` and `sed -i.bak`, and exits 0 in an empty directory under bash 3.2 and bash 5. A test SHALL run it with the local `dist/cli.js` in a temp dir, with `SPECCTX_OPENSPEC` set to the OpenSpec stand-in.

Refs: REQ-GOV-008, REQ-GOV-003

#### Scenario: SCN-GOV-012-1 The block runs
- **WHEN** the test replaces `npx -y spec-ctx` in the marked block with `node <root>/dist/cli.js` and runs it with bash in an empty temp dir
- **THEN** it exits 0 and prints the lines `refused, as expected` and `done add-mfa/1.1`
- **AND** the output of `context add-mfa/1.1` in the block holds `src/login.ts`
- **AND** the same holds under `/bin/bash` when that file exists and is not the bash on the PATH

#### Scenario: SCN-GOV-012-2 Place and markers
- **WHEN** the test reads the README
- **THEN** the `## Try it in two minutes` heading is the next `##` heading after `## What OpenSpec is`, and each of the two markers appears once, begin before end

#### Scenario: SCN-GOV-012-3 Two notes under the block
- **WHEN** the test reads the lines after `<!-- try:end -->`
- **THEN** one line says that the bundle footer on a toy project can pass 100 percent of the spec text
- **AND** one line says that `status` prints a `next:` line for plan approval, which the `specctx-run` skill handles

#### Scenario: SCN-GOV-012-4 No npx call in the test
- **WHEN** the test runs the block with a recording `npx` first on the `PATH`
- **THEN** the recording `npx` gets no call

### Requirement: REQ-GOV-014 README block for an own repo
The README SHALL hold `## Try it on your own repo` right after `## Try it in two minutes`. Its bash block SHALL show `npx -y spec-ctx init --all`, `npx -y spec-ctx adopt`, and `npx -y spec-ctx context <task>` in that order. One sentence after it SHALL say that `init` prints the next command. `docs/reference.md` SHALL show the same three commands first in its existing project path.

Refs: REQ-GOV-006, REQ-ADOPT-006

#### Scenario: SCN-GOV-014-1 The block
- **WHEN** a test reads the README
- **THEN** `## Try it on your own repo` follows `## Try it in two minutes` with no other `##` heading between them, and its bash block holds the three commands in order

#### Scenario: SCN-GOV-014-2 The reference
- **WHEN** a test reads `docs/reference.md`
- **THEN** the existing project path starts with `init --all`, `adopt`, and `context <task>`, and the `baseline write` and `gate --strict` lines follow under a later step

## ADDED Requirements

### Requirement: REQ-GOV-016 README leads with retrieval
The tagline of `README.md` SHALL name stable IDs and the specs for one task. The try-it block SHALL run `query`, `bundle`, and `context` before its first `task start`. The README SHALL say that spec-ctx works with or without the OpenSpec CLI. It SHALL NOT contain the phrase `No OpenSpec CLI required`.

Refs: REQ-GOV-006, REQ-GOV-012

#### Scenario: SCN-GOV-016-1 Tagline and CLI line
- **WHEN** the test reads `README.md`
- **THEN** line 3 contains `IDs`, `specs`, and `task`, the text holds `with or without the OpenSpec CLI`, and it holds no `No OpenSpec CLI required`

#### Scenario: SCN-GOV-016-2 Retrieval before the loop
- **WHEN** the test reads the marked try-it block
- **THEN** the lines `query`, `bundle`, and `context` each come before the first `task start`

### Requirement: REQ-GOV-017 README names the OpenSpec listing
The README SHALL say that spec-ctx is an independent project, that OpenSpec lists it under Community projects, and that OpenSpec does not endorse it. It SHALL link `https://openspec.dev/docs/community`. It SHALL NOT claim official support. The Status section SHALL NOT cite OpenSpec#2157 and SHALL keep the OpenSpec#1967 line.

Refs: REQ-GOV-006

#### Scenario: SCN-GOV-017-1 Listing sentence
- **WHEN** the test reads `README.md`
- **THEN** it links `https://openspec.dev/docs/community`, holds `independent project` and `Community projects`, every line with `endorse` also holds `not endorse`, and no line holds `official support`

#### Scenario: SCN-GOV-017-2 Status line
- **WHEN** the test reads the `## Status` section
- **THEN** it holds the link to OpenSpec#1967 and no `2157`

### Requirement: REQ-GOV-018 README release note and undo
Until 0.7.0 ships, `npx -y spec-ctx` installs 0.6.0. The README SHALL say that 0.6.0 needs the OpenSpec CLI for `gate` and has no `new change` or `archive`, and that the retrieval path works on both. It SHALL say that `adopt` only adds IDs to headers, that `git checkout openspec/` or a revert of the adopt commit undoes it, and that `adopt-report.md` lists each change.

Refs: REQ-GOV-006, REQ-ADOPT-001

#### Scenario: SCN-GOV-018-1 Version line
- **WHEN** the test reads `README.md`
- **THEN** one line holds `0.6.0`, `0.7.0`, `new change`, and `archive`, and says that the retrieval path works on both

#### Scenario: SCN-GOV-018-2 Undo adopt
- **WHEN** the test reads `README.md`
- **THEN** it holds `git checkout openspec/`, `revert`, and `adopt-report.md`, and a line that says `adopt` only adds IDs to headers
