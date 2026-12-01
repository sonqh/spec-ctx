## MODIFIED Requirements

### Requirement: REQ-GOV-006 README order
`README.md` SHALL open with the title, a headline of at most 25 words that names `task`, and an audience line. Then, in order: `## What you get`, a table of four outcomes. `## Why it exists`. `## Measured`. `## Quickstart`. `## See it work`, six `### <n>.` sub headings, each with an SVG clip. `## How it works`. `## Your agent and CI`. `## Documentation`. `## Limits`. `## Contribute`. `## License`.

Refs: REQ-GOV-003

#### Scenario: SCN-GOV-006-1 First screen
- **WHEN** a reader opens `README.md`
- **THEN** line 3 has at most 25 words and contains `task`, and the headers `## What you get`, `## Why it exists`, `## Measured`, `## Quickstart`, `## See it work`, `## How it works`, `## Your agent and CI`, `## Documentation`, `## Limits`, `## Contribute`, `## License` appear in that order

#### Scenario: SCN-GOV-006-2 Maintainer content moved
- **WHEN** `grep -c "^## Develop" README.md` runs
- **THEN** it prints 0 and `docs/CONTRIBUTING.md` has that section

#### Scenario: SCN-GOV-006-3 Current ratio
- **WHEN** the test reads `## Measured` and lists `docs/metrics/`
- **THEN** the section holds a line that starts `The newest file is` and names the newest metrics file. It holds a `| total |` row equal to the total row of that file. No line before `## Measured` matches `docs/metrics/`

#### Scenario: SCN-GOV-006-4 Graph and life cycle
- **WHEN** the test reads `docs/reference.md`
- **THEN** its `## How it finds the context` holds a fenced `mermaid` block that names `REQ-UA-004` and `Covers`, and its `## The specctx-run skill` names `specctx-bootstrap`, `specctx-next`, `specctx-done`, and `handoff write`

#### Scenario: SCN-GOV-006-5 Six clips
- **WHEN** the test reads `## See it work`
- **THEN** it holds `### 1.` to `### 6.` in order, each followed within 4 lines by an image link to `docs/demo/clips/<n>-*.svg`

### Requirement: REQ-GOV-012 README try-it block
`docs/getting-started.md` SHALL hold `## Try it on a toy project`, and the README SHALL link it. Its bash block sits between `<!-- try:begin -->` and `<!-- try:end -->`. It runs `init --all`, `adopt`, `query`, `bundle`, and `context` with `npx -y spec-ctx` and `sed -i.bak`, runs no `task` command, and exits 0 in an empty directory under bash 3.2 and bash 5. A test SHALL run it with the local `dist/cli.js` in a temp dir.

Refs: REQ-GOV-008, REQ-GOV-003

#### Scenario: SCN-GOV-012-1 The block runs
- **WHEN** the test replaces `npx -y spec-ctx` in the marked block with `node <root>/dist/cli.js` and runs it with bash in an empty temp dir
- **THEN** it exits 0, and the block holds no `task start`, `task done`, or `handoff` line
- **AND** the output of `context add-mfa/1.1` holds `REQ-UA-002`, `SCN-UA-002-1`, and `src/login.ts`
- **AND** the output of `context src/login.ts` holds `REQ-UA-002`
- **AND** the same holds under `/bin/bash` when that file exists and is not the bash on the PATH

#### Scenario: SCN-GOV-012-2 Place and markers
- **WHEN** the test reads `docs/getting-started.md` and `README.md`
- **THEN** the guide holds the `## Try it on a toy project` heading and each of the two markers once, begin before end. The README holds no marker and links the guide

#### Scenario: SCN-GOV-012-3 Two notes under the block
- **WHEN** the test reads the lines after `<!-- try:end -->`
- **THEN** one line says that the bundle footer on a toy project can pass 100 percent of the spec text
- **AND** one line says that the block uses no loop command and points to `## The specctx-run skill` in `docs/reference.md`

#### Scenario: SCN-GOV-012-4 No npx call in the test
- **WHEN** the test runs the block with a recording `npx` first on the `PATH`
- **THEN** the recording `npx` gets no call

### Requirement: REQ-GOV-013 try.sh story
`scripts/try.sh` SHALL run the story of the six demo clips of `## See it work` in the README against the local `dist/cli.js` in a temp dir. It copies `tests/fixtures/no-id-repo` and `docs/demo/specs/`, prints a `== ` heading before each step, runs `context add-mfa/1.3` after the passing `task done`, removes the temp dir on exit, and exits 0. It needs no network and no asciinema.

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
The README SHALL hold `## Quickstart` with `### Existing OpenSpec project`. Its first bash block SHALL show `npx -y spec-ctx init --all`, `adopt`, and `context <task>` in that order. The text after it SHALL name each file that `init --all` and `adopt` write, and how `git checkout openspec/` or a revert undoes `adopt`. `docs/reference.md` SHALL show the same three commands first in its existing project path.

Refs: REQ-GOV-006, REQ-ADOPT-006

#### Scenario: SCN-GOV-014-1 The block
- **WHEN** a test reads the README
- **THEN** `### Existing OpenSpec project` sits under `## Quickstart` outside fenced blocks, and its first bash block holds the three commands in order, and `### New project` follows

#### Scenario: SCN-GOV-014-2 The reference
- **WHEN** a test reads `docs/reference.md`
- **THEN** the existing project path starts with `init --all`, `adopt`, and `context <task>`, and the `baseline write` and `gate --strict` lines follow under a later step

#### Scenario: SCN-GOV-014-3 Undo adopt
- **WHEN** a test reads the text of `### Existing OpenSpec project`
- **THEN** it holds `spec-ctx.toml`, `.claude/skills`, `.agents/skills`, `openspec/config.yaml`, `.gitignore`, `git checkout openspec/`, `revert`, and `adopt-report.md`, and a line that says `adopt` only adds IDs to headers

## ADDED Requirements

### Requirement: REQ-GOV-016 README leads with outcomes
The README SHALL have at most 180 lines. The lines before its first `##` heading SHALL name the context of one task and the proof that it is done. They SHALL say that spec-ctx works with or without the OpenSpec CLI. `## What you get` SHALL hold four outcomes: context, traceability, verified execution, and resume. The README SHALL NOT contain `No OpenSpec CLI required`.

Refs: REQ-GOV-006

#### Scenario: SCN-GOV-016-1 Tagline and CLI line
- **WHEN** the test reads `README.md`
- **THEN** the lines before the first `##` heading hold `task`, `done`, and `with or without the OpenSpec CLI`, and the text holds no `No OpenSpec CLI required`

#### Scenario: SCN-GOV-016-2 Four outcomes and length
- **WHEN** the test reads `## What you get` and counts the lines of `README.md`
- **THEN** the table holds `context`, `check`, `task done`, `stale`, and `handoff write`, and the file has at most 180 lines

### Requirement: REQ-GOV-017 README names the OpenSpec listing
The README SHALL say `Listed in the OpenSpec Community`, link `https://openspec.dev/docs/community`, and say that spec-ctx is an independent project that OpenSpec does not endorse. It SHALL NOT claim official support, certification, or partnership. It SHALL NOT cite OpenSpec#2157 and SHALL keep the OpenSpec#1967 line.

Refs: REQ-GOV-006

#### Scenario: SCN-GOV-017-1 Listing sentence
- **WHEN** the test reads `README.md`
- **THEN** it links `https://openspec.dev/docs/community`, holds `Listed in the OpenSpec Community` and `independent project`, every line with `endorse` also holds `not endorse`, and no line holds `official support`, `certif`, or `partner`

#### Scenario: SCN-GOV-017-2 Status line
- **WHEN** the test reads `README.md`
- **THEN** it holds the link to OpenSpec#1967 and no `2157`

### Requirement: REQ-GOV-019 README states the limits of its evidence
The README SHALL say that the numbers of `## Measured` come from this repository and are self-reported. They are no independent benchmark and no claim about tokens, cost, or accuracy. A passing Verify command proves that the configured check passed. It does not prove that the implementation is correct.

Refs: REQ-GOV-016

#### Scenario: SCN-GOV-019-1 Measured caveats
- **WHEN** the test reads `## Measured`
- **THEN** it holds `this repository`, `self-reported`, `independent benchmark`, `token`, `cost`, and `accuracy`

#### Scenario: SCN-GOV-019-2 Verify caveat
- **WHEN** the test reads `README.md`
- **THEN** one line holds `Verify`, `configured check passed`, and `does not prove`
