## MODIFIED Requirements

### Requirement: REQ-GOV-006 README order
`README.md` SHALL open with the title, a tagline of at most 25 words that names IDs, and an audience line. Then, in order: `## What OpenSpec is`, `## Try it in two minutes`, `## Try it on your own repo`, `## What spec-ctx adds` (a table whose last row is the Verify gate), `## How it finds the context` (a Mermaid graph), `## See it work` (six clips), `## The optional loop skill`, `## Limits`, `## Measured`. No metric before `## Measured`.

Refs: REQ-GOV-003

#### Scenario: SCN-GOV-006-1 First screen
- **WHEN** a reader opens `README.md`
- **THEN** line 3 has at most 25 words and contains `IDs`, and the headers `## What OpenSpec is`, `## Try it in two minutes`, `## Try it on your own repo`, `## What spec-ctx adds`, `## How it finds the context`, `## See it work`, `## The optional loop skill`, `## Limits`, `## Measured` appear in that order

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
The README SHALL hold `## Try it in two minutes` right after `## What OpenSpec is`. Its bash block sits between `<!-- try:begin -->` and `<!-- try:end -->`. It runs `init --all`, `adopt`, `query`, `bundle`, and `context` with `npx -y spec-ctx` and `sed -i.bak`, runs no `task` command, and exits 0 in an empty directory under bash 3.2 and bash 5. A test SHALL run it with the local `dist/cli.js` in a temp dir.

Refs: REQ-GOV-008, REQ-GOV-003

#### Scenario: SCN-GOV-012-1 The block runs
- **WHEN** the test replaces `npx -y spec-ctx` in the marked block with `node <root>/dist/cli.js` and runs it with bash in an empty temp dir
- **THEN** it exits 0, and the block holds no `task start`, `task done`, or `handoff` line
- **AND** the output of `context add-mfa/1.1` holds `REQ-UA-002`, `SCN-UA-002-1`, and `src/login.ts`
- **AND** the output of `context src/login.ts` holds `REQ-UA-002`
- **AND** the same holds under `/bin/bash` when that file exists and is not the bash on the PATH

#### Scenario: SCN-GOV-012-2 Place and markers
- **WHEN** the test reads the README
- **THEN** the `## Try it in two minutes` heading is the next `##` heading after `## What OpenSpec is`, and each of the two markers appears once, begin before end

#### Scenario: SCN-GOV-012-3 Two notes under the block
- **WHEN** the test reads the lines after `<!-- try:end -->`
- **THEN** one line says that the bundle footer on a toy project can pass 100 percent of the spec text
- **AND** one line says that the block uses no loop command and that `## The optional loop skill` shows the loop

#### Scenario: SCN-GOV-012-4 No npx call in the test
- **WHEN** the test runs the block with a recording `npx` first on the `PATH`
- **THEN** the recording `npx` gets no call

### Requirement: REQ-GOV-013 try.sh story
`scripts/try.sh` SHALL run the story of the six demo clips and `## The optional loop skill` of the README against the local `dist/cli.js` in a temp dir. It copies `tests/fixtures/no-id-repo` and `docs/demo/specs/`, prints a `== ` heading before each step, runs `context add-mfa/1.3` after the passing `task done`, removes the temp dir on exit, and exits 0. It needs no network and no asciinema.

Refs: REQ-GOV-008, REQ-GOV-012

#### Scenario: SCN-GOV-013-1 The story
- **WHEN** the test runs `bash scripts/try.sh` after a build
- **THEN** it exits 0, the output holds `== ` headings, the line `refused, as expected`, and the line `done add-mfa/1.3`
- **AND** the output after the `context add-mfa/1.3` heading holds `src/login.ts`

#### Scenario: SCN-GOV-013-2 Cleanup
- **WHEN** `scripts/try.sh` ends with success, run with its own `TMPDIR`
- **THEN** that `TMPDIR` is empty, and `git status --porcelain` of the repository is the same as before the run

#### Scenario: SCN-GOV-013-3 Small share
- **WHEN** the test reads the `-- bundle` footer of the output
- **THEN** the share of spec text is under 25 percent

#### Scenario: SCN-GOV-013-4 No network
- **WHEN** the test runs `bash scripts/try.sh` with a recording `npx` first on the `PATH` and a shell value of `SPECCTX_OPENSPEC` that names that `npx`
- **THEN** the recording `npx` gets no call

### Requirement: REQ-GOV-014 README block for an own repo
The README SHALL hold `## Try it on your own repo` right after `## Try it in two minutes`. Its bash block SHALL show `npx -y spec-ctx init --all`, `adopt`, and `context <task>` in that order. The text after it SHALL say that `init` prints the next command, and how `git checkout openspec/` or a revert undoes `adopt`. `docs/reference.md` SHALL show the same three commands first in its existing project path.

Refs: REQ-GOV-006, REQ-ADOPT-006

#### Scenario: SCN-GOV-014-1 The block
- **WHEN** a test reads the README
- **THEN** `## Try it on your own repo` follows `## Try it in two minutes` with no other `##` heading outside fenced blocks between them, and its bash block holds the three commands in order

#### Scenario: SCN-GOV-014-2 The reference
- **WHEN** a test reads `docs/reference.md`
- **THEN** the existing project path starts with `init --all`, `adopt`, and `context <task>`, and the `baseline write` and `gate --strict` lines follow under a later step

#### Scenario: SCN-GOV-014-3 Undo adopt
- **WHEN** a test reads the text of `## Try it on your own repo`
- **THEN** it holds `git checkout openspec/`, `revert`, and `adopt-report.md`, and a line that says `adopt` only adds IDs to headers

## ADDED Requirements

### Requirement: REQ-GOV-016 README leads with retrieval
The tagline of `README.md` SHALL name stable IDs and the specs for one task. The try-it block SHALL run `query`, `bundle`, and `context`, and no `task` command. The README SHALL say that spec-ctx works with or without the OpenSpec CLI. It SHALL NOT contain the phrase `No OpenSpec CLI required`.

Refs: REQ-GOV-006, REQ-GOV-012

#### Scenario: SCN-GOV-016-1 Tagline and CLI line
- **WHEN** the test reads `README.md`
- **THEN** line 3 contains `IDs`, `specs`, and `task`, the text holds `with or without the OpenSpec CLI`, and it holds no `No OpenSpec CLI required`

#### Scenario: SCN-GOV-016-2 Retrieval only
- **WHEN** the test reads the marked try-it block
- **THEN** it holds `query`, `bundle`, and `context` lines and no `task start` or `task done` line

### Requirement: REQ-GOV-017 README names the OpenSpec listing
The README SHALL say that spec-ctx is an independent project, that OpenSpec lists it under Community projects, and that OpenSpec does not endorse it. It SHALL link `https://openspec.dev/docs/community`. It SHALL NOT claim official support. The Status section SHALL NOT cite OpenSpec#2157 and SHALL keep the OpenSpec#1967 line.

Refs: REQ-GOV-006

#### Scenario: SCN-GOV-017-1 Listing sentence
- **WHEN** the test reads `README.md`
- **THEN** it links `https://openspec.dev/docs/community`, holds `independent project` and `Community projects`, every line with `endorse` also holds `not endorse`, and no line holds `official support`

#### Scenario: SCN-GOV-017-2 Status line
- **WHEN** the test reads the `## Status` section
- **THEN** it holds the link to OpenSpec#1967 and no `2157`
