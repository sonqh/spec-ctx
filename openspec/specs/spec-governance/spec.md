# spec-governance Specification

## Purpose
Rules this repository holds itself to. The same rules ship to users through the schema bundle in change 003.

## Requirements

### Requirement: REQ-GOV-001 ID on every artifact
Every requirement, scenario, task, and design decision in this repo SHALL carry an ID per ADR-002. Every code file that implements a requirement SHALL carry its tag. Every test that covers one SHALL carry `Covers:`.

Refs: ADR-002

#### Scenario: SCN-GOV-001-1 Check passes
- **WHEN** `specctx check --strict` runs on this repository before archive
- **THEN** it prints `0 findings`

#### Scenario: SCN-GOV-001-2 Check passes with an open change
- **WHEN** `specctx check --strict` runs on a copy of this repository with an active change that holds an open task
- **THEN** it exits 0, prints `0 findings`, and the only other lines are `manual-evidence` warnings and `deferred:` notices, one of them for that change

### Requirement: REQ-GOV-002 IDs never reused
A removed ID SHALL be added to `decisions/retired-ids.md` with date and reason. `check` SHALL report `reused-id` when a retired ID appears as a canonical entry. It SHALL report it for a scenario ID in an ADDED or MODIFIED block of an active change. The main spec and archived changes keep their copies.

#### Scenario: SCN-GOV-002-1 Retired ID reappears
- **WHEN** `retired-ids.md` lists `REQ-QRY-009` and a spec defines it
- **THEN** `check` exits 1 with `reused-id REQ-QRY-009`

#### Scenario: SCN-GOV-002-2 Retired scenario ID in an active change
- **WHEN** `retired-ids.md` lists `SCN-AA-001-2` and an ADDED or MODIFIED block of an active change holds it
- **THEN** `check` reports `reused-id` for it, and none for the main spec or an archived delta

### Requirement: REQ-GOV-003 Writing style and gates
Every markdown file SHALL pass `specctx lint tells --baseline 0` and `specctx lint ste --baseline 0 --disable synonym-rotation`. The pre-commit hook and CI SHALL run both through `specctx gate`, `specctx check --strict`, and `openspec validate --all --strict`.

Refs: ADR-005

#### Scenario: SCN-GOV-003-1 CI gate
- **WHEN** a push adds a markdown file with a semicolon
- **THEN** the `specs` CI job fails

### Requirement: REQ-GOV-006 README order
`README.md` SHALL open with a headline of at most 25 words that names `task`. It SHALL show a task context example, an existing project quickstart, and other context lookups before the optional workflow. The six demo clips remain under `docs/demo/clips/`.

Refs: REQ-GOV-003

#### Scenario: SCN-GOV-006-1 First screen
- **WHEN** a reader opens `README.md`
- **THEN** line 3 has at most 25 words and contains `task`. The context example, quickstart, lookup table, metrics, and optional workflow appear in that order

#### Scenario: SCN-GOV-006-2 Maintainer content moved
- **WHEN** `grep -c "^## Develop" README.md` runs
- **THEN** it prints 0 and `docs/CONTRIBUTING.md` has that section

#### Scenario: SCN-GOV-006-3 Current ratio
- **WHEN** the test reads `## Measured` and lists `docs/metrics/`
- **THEN** the section holds a line that starts `The newest file is` and names the newest metrics file. It holds a `| total |` row equal to the total row of that file. No line before `## Measured` matches `docs/metrics/`

#### Scenario: SCN-GOV-006-4 Graph and life cycle
- **WHEN** the test reads `docs/reference.md`
- **THEN** its `## How it finds the context` holds a fenced `mermaid` block that names `REQ-UA-004` and `Covers`, and its `## The specctx-run skill` names `specctx-bootstrap`, `specctx-next`, `specctx-done`, and `handoff write`

#### Scenario: SCN-GOV-006-5 Task context example
- **WHEN** the test reads `## See what your agent gets`
- **THEN** the example uses `context` and shows a requirement, a scenario, and tagged code and test locations

### Requirement: REQ-GOV-004 Local gate before push
`.githooks/pre-push` SHALL run `scripts/ci-local.sh`, which runs the same steps as the CI workflow: `specctx gate --strict`, `bun run typecheck`, `bun run test`, `bun run test:node`, and the help text lint. A failing step SHALL block the push. `SPECCTX_SKIP_PUSH_GATE=1` SHALL skip the hook and print `push gate skipped` so the skip is visible in the terminal. `CLAUDE.md` SHALL state the rule: run `bun run ci:local` before every push.

Refs: REQ-GOV-003, REQ-CLI-004

#### Scenario: SCN-GOV-004-1 Blocked push
- **WHEN** a test fails and `git push` runs with the hook enabled
- **THEN** the push is rejected and the output names the failing step

#### Scenario: SCN-GOV-004-2 Same steps as CI
- **WHEN** `scripts/ci-local.sh` and `.github/workflows/ci.yml` are compared
- **THEN** every `run:` command of the `code` and `specs` jobs appears in the script

### Requirement: REQ-GOV-005 CI runs once per push
The CI workflow SHALL run on `push` to `main` and on `pull_request` only. It SHALL set `concurrency` with `cancel-in-progress: true` keyed by ref, so a new push cancels the run of the previous one. The `code` job SHALL run only when `src/**`, `tests/**`, `package.json`, or `bun.lock` changed.

#### Scenario: SCN-GOV-005-1 Docs only push
- **WHEN** a push changes only `docs/*.md`
- **THEN** the `specs` job runs and the `code` job is skipped

#### Scenario: SCN-GOV-005-2 Two pushes in a row
- **WHEN** a second push lands while the first run is in progress
- **THEN** the first run is cancelled

### Requirement: REQ-GOV-007 A version bump is a release
`version` in `package.json` SHALL change only in a commit whose subject starts with `release:`. The pre-commit hook SHALL reject any other staged change to that field with the message `package.json version changed. A version bump publishes to npm. Use a commit subject that starts with "release:".` `CLAUDE.md` SHALL state the rule.

Refs: REQ-DIST-004, REQ-GOV-003

#### Scenario: SCN-GOV-007-1 Bump without the subject
- **WHEN** a commit changes `version` in `package.json` and its subject is `fix typo`
- **THEN** the pre-commit hook exits 1 with the message above

#### Scenario: SCN-GOV-007-2 Bump with the subject
- **WHEN** a commit changes `version` and its subject is `release: 0.1.1`
- **THEN** the pre-commit hook passes

#### Scenario: SCN-GOV-007-3 Other package.json edits
- **WHEN** a commit changes a script in `package.json` and not `version`
- **THEN** the pre-commit hook passes

### Requirement: REQ-GOV-008 Demo story
The demo SHALL be six clips under `docs/demo/clips/`, one command each, in order on one project before adopt: `adopt --dry-run` then `adopt`. `status`. `task next`. `task start` with its footer. A failing `task done`, the edit, and a passing `task done`. `handoff write` and the handoff head. No caption inside a clip. Each clip under 7 seconds. The SVGs under 400 kB in all. `loop.txt` holds the six transcripts, one heading line per step.

Refs: REQ-GOV-003, REQ-TASK-002, REQ-TASK-003, REQ-CLI-008

#### Scenario: SCN-GOV-008-1 Transcript has the story
- **WHEN** the test reads `docs/demo/loop.txt`
- **THEN** it has the lines `# 1.` to `# 6.` in order, `-> ### Requirement: REQ-`, `-- bundle `, `The task stays open.`, `done add-mfa/1.3`, and `$ specctx handoff write`, and no line starts with `$ specctx stats`

#### Scenario: SCN-GOV-008-2 Size
- **WHEN** the test stats the six SVG files and reads each cast duration
- **THEN** the sizes sum to under 400 kB and every duration is under 7 seconds

#### Scenario: SCN-GOV-008-3 Find the full demo
- **WHEN** a reader opens the optional workflow section of the README
- **THEN** it links the transcript in `docs/demo/loop.txt`

### Requirement: REQ-GOV-009 Archive guidance of this repository
`openspec/config.yaml` of this repository SHALL list under `operations.archive.guidance` every pre-archive step. The steps are `node dist/cli.js stats --write` and its README total row, a `## Purpose` in a new capability delta, the README `Archived:` line, the change in `## Unreleased` of `CHANGELOG.md`, `docs/verification/<NNN>.md`, and `bun run ci:local`. The rebuild line SHALL name `node dist/cli.js build`. No line SHALL name the OpenSpec CLI.

Refs: REQ-SKL-003, REQ-GOV-004, REQ-STAT-010

#### Scenario: SCN-GOV-009-1 Guidance names every step
- **WHEN** the test reads `operations.archive.guidance` in `openspec/config.yaml`
- **THEN** it finds each of the steps, and it finds the lines that name `check --strict` and `Rebuild the index`, and it finds no line that names `openspec validate`. The `Rebuild the index` line names `node dist/cli.js build`

### Requirement: REQ-GOV-010 CI rerun job
`.github/workflows/ci.yml` SHALL have a job `rerun` that runs on `pull_request` only, with `permissions: contents: read`. It SHALL check out with `fetch-depth: 0`, install and build, then run the local action with `rerun: true`, `base: origin/${{ github.base_ref }}`, and `specctx: node dist/cli.js`.

Refs: REQ-DIST-010, REQ-GOV-005

#### Scenario: SCN-GOV-010-1 Job shape
- **WHEN** a reader opens the `rerun` job of `ci.yml`
- **THEN** it has the `pull_request` guard, `contents: read`, `fetch-depth: 0`, and a `uses: ./` step with the three inputs

#### Scenario: SCN-GOV-010-2 Push to main
- **WHEN** a push lands on `main`
- **THEN** the `rerun` job does not run

### Requirement: REQ-GOV-011 README links for npm
Every link and image in `README.md` that points into the repository SHALL be an absolute `https://github.com/sonqh/spec-ctx/blob/main/` URL. An image MAY use `https://raw.githubusercontent.com/sonqh/spec-ctx/main/`. npm shows the README without `docs/`. A test SHALL fail on a relative target. The README SHALL say next to `adopt --dry-run` that the exit code is 1 when headers need IDs.

Refs: REQ-GOV-006, REQ-ADOPT-001

#### Scenario: SCN-GOV-011-1 No relative target
- **WHEN** the README test reads `README.md`, then a copy with the link `docs/getting-started.md` and a copy with an image at `docs/demo/clips/1-adopt.svg`
- **THEN** the real file passes, both copies fail, and a target that starts with `#` or `https://` passes

#### Scenario: SCN-GOV-011-2 Dry run exit code
- **WHEN** a reader looks at the `adopt --dry-run` line of the README
- **THEN** one short sentence next to it says the exit code is 1 when headers need IDs, and `adopt --dry-run` still exits 1 in that case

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
`scripts/try.sh` SHALL run the story of the six clips under `docs/demo/clips/` against the local `dist/cli.js` in a temp dir. It copies `tests/fixtures/no-id-repo` and `docs/demo/specs/`, prints a `== ` heading before each step, runs `context add-mfa/1.3` after the passing `task done`, removes the temp dir on exit, and exits 0. It needs no network and no asciinema.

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
The README SHALL show plain `init` and `adopt`, a task with a requirement citation, and `context` for that task. It SHALL name the setup files, the adoption report, and how to undo adoption. The reference SHALL show the same path before the optional gate.

Refs: REQ-GOV-006, REQ-ADOPT-006

#### Scenario: SCN-GOV-014-1 The block
- **WHEN** a test reads the existing project quickstart in the README
- **THEN** it shows `init` and `adopt`, a task with a requirement citation, and `context` for that task, in that order

#### Scenario: SCN-GOV-014-2 The reference
- **WHEN** a test reads `docs/reference.md`
- **THEN** the existing project path starts with `init`, `adopt`, and `context <task>`. The `baseline write` and `gate --strict` lines follow under a later step

#### Scenario: SCN-GOV-014-3 Undo adopt
- **WHEN** a test reads the existing project quickstart in the README
- **THEN** it names `spec-ctx.toml`, `.gitignore`, and `adopt-report.md`, and says to revert the commit that contains the adoption edits

### Requirement: REQ-GOV-015 No OpenSpec CLI in CI
`scripts/no-openspec.sh` SHALL set up a shim directory with `openspec` and `npx`. A call to `openspec`, or to `npx` with `openspec` or `fission-ai` in its arguments, SHALL write a marker and exit 127. `scripts/ci-local.sh` and `ci.yml` SHALL put the directory first on the PATH before the test steps and assert no marker after them. No other script SHALL run OpenSpec, but the four `scripts/record-*-goldens.mjs`, which pin 2.2.0.

Refs: ADR-011, REQ-GOV-004, REQ-DIST-021

#### Scenario: SCN-GOV-015-1 Clean run
- **WHEN** `bash scripts/ci-local.sh` runs its steps with the shim first on the PATH
- **THEN** no marker file exists after the last step and the script exits 0

#### Scenario: SCN-GOV-015-2 A call is caught
- **WHEN** `bash scripts/no-openspec.sh selftest` calls `npx -y @fission-ai/openspec@latest` and `openspec`, and a plain `npx --version`
- **THEN** it uses its own temp shim and marker directories. The two OpenSpec calls write markers and exit 127. The plain call passes through. The script exits 0

#### Scenario: SCN-GOV-015-3 Wired into CI
- **WHEN** the test reads `scripts/ci-local.sh`, `.github/workflows/ci.yml`, `tests/`, and `scripts/`
- **THEN** both files name `scripts/no-openspec.sh`, and no other file runs `npx` or `openspec` against OpenSpec except the four recorder scripts

### Requirement: REQ-GOV-016 README leads with outcomes
The README SHALL have at most 180 lines. It SHALL introduce task context and stable IDs before the first section. It SHALL say that retrieval works with or without the OpenSpec CLI. Verification, evidence, and handoff belong in the optional workflow section.

Refs: REQ-GOV-006

#### Scenario: SCN-GOV-016-1 Tagline and CLI line
- **WHEN** the test reads `README.md`
- **THEN** the introduction names a task and stable IDs. The context example section says retrieval works with or without the OpenSpec CLI

#### Scenario: SCN-GOV-016-2 Optional workflow and length
- **WHEN** the test reads the optional workflow section and counts the lines of `README.md`
- **THEN** the section covers `task done`, stale evidence, `check`, and `handoff write`, and the file has at most 180 lines

### Requirement: REQ-GOV-017 README upstream references
The README SHALL keep the OpenSpec#1967 link. It SHALL link to the OpenSpec Community listing in the introduction. It SHALL omit claims of official support, certification, or partnership.

Refs: REQ-GOV-006

#### Scenario: SCN-GOV-017-1 Listing paragraph
- **WHEN** the test reads `README.md`
- **THEN** the introduction names and links the OpenSpec Community listing, and the README makes no claim of official support, certification, or partnership

#### Scenario: SCN-GOV-017-2 Upstream link
- **WHEN** the test reads `README.md`
- **THEN** it holds the link to OpenSpec#1967 and no reference to OpenSpec#2157

### Requirement: REQ-GOV-019 README states the limits of its evidence
The README SHALL say that the numbers of `## Measured` come from this repository and are self-reported. They are no independent benchmark and no claim about tokens, cost, or accuracy. A passing Verify command proves that the configured check passed. It does not prove that the implementation is correct.

Refs: REQ-GOV-016

#### Scenario: SCN-GOV-019-1 Measured caveats
- **WHEN** the test reads `## Measured`
- **THEN** it holds `this repository`, `self-reported`, `independent benchmark`, `token`, `cost`, and `accuracy`

#### Scenario: SCN-GOV-019-2 Verify caveat
- **WHEN** the test reads `README.md`
- **THEN** one line holds `Verify`, `configured check passed`, and `does not prove`

### Requirement: REQ-GOV-020 Companion wording
No user-facing file SHALL say that spec-ctx needs no OpenSpec CLI. The guide and the reference SHALL say that it works with or without the CLI. The files are the README, the `docs/` pages that are not dated records, the skills and their copies, and the help text. They also include the `package.json` description, `CLAUDE.md`, and the `## Unreleased` section of `CHANGELOG.md`.

Refs: ADR-014, REQ-GOV-016

#### Scenario: SCN-GOV-020-1 No needs-nothing wording
- **WHEN** the test reads the listed files
- **THEN** none holds `needs no OpenSpec`, `No OpenSpec CLI needed`, `No OpenSpec CLI required`, `starts no OpenSpec`, or `No OpenSpec program runs`

#### Scenario: SCN-GOV-020-2 The companion sentence
- **WHEN** the test reads `docs/getting-started.md`, `docs/reference.md`, and `package.json`
- **THEN** the guide and the reference say `with or without the OpenSpec CLI`, and the `description` names OpenSpec requirements

#### Scenario: SCN-GOV-020-3 Bug link and no endorsement wording
- **WHEN** the test reads `src/cli/upstream.ts` and the files of SCN-GOV-020-1
- **THEN** the bug link names `github.com/sonqh/spec-ctx` and never the OpenSpec repository, and no file says `official`, `endorsed`, or `supported by OpenSpec`
