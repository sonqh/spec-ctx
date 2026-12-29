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
Every markdown file SHALL pass both linters of `scripts/lint/` (REQ-LINT-005). CI SHALL run them on each push. The pre-commit hook SHALL run them on the staged files, and `specctx check --strict`, which holds the native validate. It SHALL not start the OpenSpec CLI, because that CLI refuses a change with only its proposal.

Refs: ADR-005, REQ-CHK-029, REQ-LINT-005

#### Scenario: SCN-GOV-003-1 CI gate
- **WHEN** a push adds a markdown file with a semicolon
- **THEN** the `specs` CI job fails

#### Scenario: SCN-GOV-003-2 Hook at the proposal stop
- **WHEN** the pre-commit hook runs on a commit that adds only the `proposal.md` of a change and its `.openspec.yaml`
- **THEN** the hook exits 0 and starts no `npx` and no `openspec`

### Requirement: REQ-GOV-006 README order
`README.md` SHALL open with a headline of at most 25 words that names `task`. It SHALL show a task context example, a quickstart for an existing project, and the other lookups before the optional workflow. It SHALL promise only what the last release does. Its figures SHALL need no edit for a release. The six demo clips remain under `docs/demo/clips/`.

Refs: REQ-GOV-003

#### Scenario: SCN-GOV-006-1 First screen
- **WHEN** a reader opens `README.md`
- **THEN** line 3 has at most 25 words and contains `task`. The picture, the context example, the quickstart, the lookup table, and the optional workflow appear in that order

#### Scenario: SCN-GOV-006-2 Maintainer content moved
- **WHEN** `grep -c "^## Develop" README.md` runs
- **THEN** it prints 0 and `docs/CONTRIBUTING.md` has that section

#### Scenario: SCN-GOV-006-3 Current ratio
- **WHEN** the test reads the picture of `README.md` and its text for a screen reader
- **THEN** both hold the same three figures, and the figure for `context` equals the default budget of the engine
- **AND** `README.md` names no file of `docs/metrics/`

#### Scenario: SCN-GOV-006-4 Graph and life cycle
- **WHEN** the test reads `docs/reference.md`
- **THEN** its `## How it finds the context` holds a fenced `mermaid` block that names `REQ-UA-004` and `Covers`, and its `## The specctx-run skill` names `specctx-run` and `handoff write`

#### Scenario: SCN-GOV-006-5 Task context example
- **WHEN** the test reads `## See what your agent gets`
- **THEN** the example uses `context` and shows a requirement, a scenario, and tagged code and test locations
- **AND** each line of it is in the output of that command on the toy project of `docs/getting-started.md`, in the same order

### Requirement: REQ-GOV-004 Local gate before push
`.githooks/pre-push` SHALL run `scripts/ci-local.sh`, which runs the same steps as the CI workflow. A failing step SHALL block the push. `SPECCTX_SKIP_PUSH_GATE=1` SHALL skip the hook and print `push gate skipped` so the skip is visible in the terminal. `CLAUDE.md` SHALL state the rule: run `bun run ci:local` before every push, except a push that holds only a plan. That one needs `gate --strict`.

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
`operations.archive.guidance` in `openspec/config.yaml` of this repository SHALL hold three steps: `check --strict` before the archive, `check --strict` after it, and one `bun run ci:local` before the push. A rule for tasks SHALL say that no Verify holds that run. `CHANGELOG.md` SHALL change only for a release, as `docs/CONTRIBUTING.md` says. No line SHALL name the OpenSpec CLI.

Refs: REQ-SKL-003, REQ-SKL-016, REQ-GOV-004

#### Scenario: SCN-GOV-009-1 Guidance names every step
- **WHEN** the test reads `operations.archive.guidance` in `openspec/config.yaml`
- **THEN** it finds the three steps in this order and no other line. No line names `openspec validate`, `CHANGELOG.md`, `README.md`, `docs/metrics/`, or `docs/verification/`

#### Scenario: SCN-GOV-009-2 The rule for tasks
- **WHEN** the test reads `rules.tasks` in `openspec/config.yaml`
- **THEN** one rule says that a Verify runs only the tests of its task, and that no Verify holds `bun run ci:local`

#### Scenario: SCN-GOV-009-3 The release steps
- **WHEN** the test reads `## Release` in `docs/CONTRIBUTING.md`
- **THEN** it has a command for the archived proposals and one for the merged pull requests. It names `CHANGELOG.md`, `README.md`, `package.json`, `src/version.ts`, and the subject `release:`. It names no `stats`. `README.md` has no `Archived:` line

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
`docs/getting-started.md` SHALL hold `## Try it on a toy project`, and the README SHALL link it. Its bash block sits between `<!-- try:begin -->` and `<!-- try:end -->`. It runs `init --all`, `adopt`, `query`, `bundle`, and `context` with `npx -y spec-ctx` and `sed -i.bak`, runs no `task` command, and exits 0 in an empty directory under bash 3.2 and bash 5. A test SHALL run it with the local `dist/cli.js` in a temp dir. Its project is the shop of the README.

Refs: REQ-GOV-008, REQ-GOV-003

#### Scenario: SCN-GOV-012-1 The block runs
- **WHEN** the test replaces `npx -y spec-ctx` in the marked block with `node <root>/dist/cli.js` and runs it with bash in an empty temp dir
- **THEN** it exits 0, and the block holds no `task start`, `task done`, or `handoff` line
- **AND** the output of `context free-delivery/1.1` holds `REQ-ORD-002`, `SCN-ORD-002-1`, and `src/delivery.ts`
- **AND** the output of `context src/delivery.ts` holds `REQ-ORD-002`
- **AND** the same holds under `/bin/bash` when that file exists and is not the bash on the PATH

#### Scenario: SCN-GOV-012-2 Place and markers
- **WHEN** the test reads `docs/getting-started.md` and `README.md`
- **THEN** the guide holds the `## Try it on a toy project` heading and each of the two markers once, begin before end. The README holds no marker and links the guide

#### Scenario: SCN-GOV-012-3 Two notes under the block
- **WHEN** the test reads the lines after `<!-- try:end -->`
- **THEN** one line says that `context` prints the rule of the task and names its code and its test
- **AND** one line says that the block uses no loop command and points to `## The specctx-run skill` in `docs/reference.md`

#### Scenario: SCN-GOV-012-4 No npx call in the test
- **WHEN** the test runs the block with a recording `npx` first on the `PATH`
- **THEN** the recording `npx` gets no call

#### Scenario: SCN-GOV-012-5 A paste into zsh
- **WHEN** the test reads the block without the text of its files
- **THEN** no line holds a `#` comment, because an interactive zsh takes a pasted one as a command and the block stops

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
`scripts/no-openspec.sh` SHALL set up a shim directory with `openspec` and `npx`. A call to `openspec`, or to `npx` with `openspec` or `fission-ai` in its arguments, SHALL write a marker and exit 127. `scripts/ci-local.sh` and `ci.yml` SHALL put it first on the PATH before the tests. They SHALL assert no marker after. No other file SHALL run OpenSpec but the four `scripts/record-*-goldens.mjs`, `scripts/upstream-lib.mjs`, and `scripts/upstream-check.mjs`.

Refs: ADR-011, REQ-GOV-004, REQ-DIST-021

#### Scenario: SCN-GOV-015-1 Clean run
- **WHEN** `bash scripts/ci-local.sh` runs its steps with the shim first on the PATH
- **THEN** no marker file exists after the last step and the script exits 0

#### Scenario: SCN-GOV-015-2 A call is caught
- **WHEN** `bash scripts/no-openspec.sh selftest` calls `npx -y @fission-ai/openspec@latest` and `openspec`, and a plain `npx --version`
- **THEN** it uses its own temp shim and marker directories. The two OpenSpec calls write markers and exit 127. The plain call passes through. The script exits 0

#### Scenario: SCN-GOV-015-3 Wired into CI
- **WHEN** the test reads `scripts/ci-local.sh`, `.github/workflows/ci.yml`, `tests/`, and `scripts/`
- **THEN** both files name `scripts/no-openspec.sh`, and no other file runs `npx` or `openspec` against OpenSpec except the four recorder scripts, `scripts/upstream-lib.mjs`, and `scripts/upstream-check.mjs`

### Requirement: REQ-GOV-016 README leads with outcomes
The README SHALL have at most 180 lines. It SHALL introduce task context before the first section, and stable IDs as a benefit before the quickstart. It SHALL say that spec-ctx works with or without the OpenSpec CLI. Verification, evidence, and handoff belong in the optional workflow section.

Refs: REQ-GOV-006

#### Scenario: SCN-GOV-016-1 Tagline and CLI line
- **WHEN** the test reads `README.md`
- **THEN** the introduction names a task and no Verify command. The benefits name a stable ID, and one line says that spec-ctx works with or without the OpenSpec CLI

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
The README SHALL say where its figures come from, and that they are self-reported. They are no independent benchmark and no claim about tokens, cost, or accuracy. A passing Verify command proves that the configured check passed. It does not prove that the implementation is correct.

Refs: REQ-GOV-016

#### Scenario: SCN-GOV-019-1 Measured caveats
- **WHEN** the test reads the answer about the figures under `## Questions`
- **THEN** it holds `public projects`, `self-reported`, `independent benchmark`, `token`, `cost`, and `accuracy`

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

### Requirement: REQ-GOV-021 Page for a repo with both CLIs
`docs/upstream.md` SHALL list the seven contract items C1 to C7 of ADR-014. Each row names the test that enforces it now and the check of the weekly workflow. The page SHALL say what each CLI does and where `archive`, `new change`, and `validate` overlap. It SHALL cover the `[gate] openspec` opt in, the authority of OpenSpec on the grammar, and how to report drift. The reference and the README list SHALL link it.

Refs: ADR-014, REQ-GOV-020, REQ-DIST-022

#### Scenario: SCN-GOV-021-1 Seven items with their checks
- **WHEN** the test reads `docs/upstream.md`
- **THEN** it holds a row for each of C1 to C7. Each row names a test file under `tests/` and a check of the weekly workflow, and each named file exists

#### Scenario: SCN-GOV-021-2 C5 and C7 name their writers
- **WHEN** the test reads the rows of C5 and C7 in `docs/upstream.md`
- **THEN** C5 names `adopt`, `new change`, `archive`, and the `init` templates, and C7 names `config.yaml` and `.openspec.yaml`

#### Scenario: SCN-GOV-021-3 Page content
- **WHEN** the test reads `docs/upstream.md`
- **THEN** it names `archive`, `new change`, `validate`, `[gate] openspec`, and `upstream-drift`, and says that OpenSpec is the authority on the grammar

#### Scenario: SCN-GOV-021-4 Links and wording
- **WHEN** the test reads `docs/reference.md`, `README.md`, and `docs/upstream.md`
- **THEN** the first two link `docs/upstream.md`, and the page holds none of `needs no OpenSpec`, `official`, `endorsed`, `supported by OpenSpec`, and `community`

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

### Requirement: REQ-GOV-023 Run check of C1, C5, and C7
`scripts/upstream-check.mjs --version <v>` SHALL work only in temp dirs. It SHALL run `adopt` and `archive` on fixture repos and run upstream `validate --all --strict` on each tree. It SHALL run `new change` in its own repo and check it with `status --change` only. It SHALL fill the four `init` templates into a change folder and validate that folder. It SHALL exit 1 and name the file on a rejection.

Refs: ADR-014, REQ-GOV-022

#### Scenario: SCN-GOV-023-1 Upstream accepts the trees
- **WHEN** `scripts/upstream-check.mjs --version 9.9.9` runs with `SPECCTX_UPSTREAM_CMD` set to a fake command that exits 0 and logs its arguments
- **THEN** it exits 0, and the log holds `validate --all --strict` for the adopt and archive trees, `status --change` for the `new change` repo, and `validate` for the filled template folder

#### Scenario: SCN-GOV-023-2 Upstream rejects a tree
- **WHEN** the fake command exits 1 and prints an error that names a spec file
- **THEN** `scripts/upstream-check.mjs` exits 1, prints that file name, and leaves no file outside the temp dirs

#### Scenario: SCN-GOV-023-3 A fresh change gets status only
- **WHEN** the fake command logs its arguments
- **THEN** the `new change` repo gets `status --change <name>` and never `validate`. The log shows no `validate` for a change with no delta

### Requirement: REQ-GOV-024 Config key set
`scripts/upstream-keys.json` SHALL list, for `config.yaml` and for `.openspec.yaml`, the keys that upstream defines, with the source file and tag. A test SHALL run `init` and `new change` in a temp dir. It SHALL fail when a written key is not in the list of its file, or when `operations.<id>` holds a key other than `guidance`.

Refs: ADR-014, REQ-GOV-021

#### Scenario: SCN-GOV-024-1 Written keys match the list
- **WHEN** the test runs `init --all` and `new change` in a temp dir
- **THEN** each key of `config.yaml` is in its list, each key of `.openspec.yaml` is in its list, and each `operations.<id>` holds only `guidance`

#### Scenario: SCN-GOV-024-2 An extra key fails
- **WHEN** the test checks the written keys against the lists with one key removed from each file
- **THEN** the check names each removed key as not defined upstream, with its file

### Requirement: REQ-GOV-025 Weekly upstream workflow
`upstream.yml` SHALL run each week and on `workflow_dispatch`, for the floor 2.2.0 and the npm latest version. A `resolve` job SHALL read it with `npm view` and stop early when it equals the floor or a cached passed version. A `check` job SHALL run the recorders in compare mode and `scripts/upstream-check.mjs`. A `report` job SHALL open or update one `upstream-drift` issue here. `ci.yml` and `ci:local` SHALL NOT run it.

Refs: ADR-014, REQ-GOV-015, REQ-GOV-022, REQ-GOV-023

#### Scenario: SCN-GOV-025-1 Triggers, matrix, permissions, and time limit
- **WHEN** the test reads `.github/workflows/upstream.yml`
- **THEN** it has a `schedule` cron, `workflow_dispatch`, and the version 2.2.0. The matrix holds the resolved number, never the word `latest`. Each job has `timeout-minutes: 30`. Only `report` has `issues: write`, and every other job has `contents: read`. Each `uses:` names a major version

#### Scenario: SCN-GOV-025-2 Kept out of the default path
- **WHEN** the test reads `ci.yml`, `scripts/ci-local.sh`, and `package.json`
- **THEN** none names `upstream.yml`, `upstream-check`, or `--compare`

#### Scenario: SCN-GOV-025-3 Resolve and early stop
- **WHEN** the test reads `.github/workflows/upstream.yml`
- **THEN** a `resolve` job holds `npm view @fission-ai/openspec version` and an `actions/cache/restore@v4` step with `lookup-only: true`. A last `actions/cache/save@v4` step of the `check` job has `if: success()` and a real file as its path

#### Scenario: SCN-GOV-025-4 Failure opens or updates one issue
- **WHEN** the test reads the `report` job of `.github/workflows/upstream.yml`
- **THEN** it has `needs: check` and `if: failure()`. It creates the label `upstream-drift` when it is missing, lists the open issues with that label, comments on one when it exists, and otherwise creates one. It targets only `github.context.repo`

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

### Requirement: REQ-GOV-032 Lost starts in the lane tests
A worker of a lane test that loses a start SHALL wait before its next try. Each worker of one test waits a different time, and the first one does not wait. After 20 lost starts the worker SHALL stop with an error. The error gives each different reason once, with its count, on one line.

Refs: ADR-016, REQ-LOOP-033, REQ-VER-017

#### Scenario: SCN-GOV-032-1 Different waits
- **WHEN** two workers lose the same three starts
- **THEN** no wait of one worker has the length of a wait of the other one, and the first worker does not wait

#### Scenario: SCN-GOV-032-2 The worker gives up
- **WHEN** a worker loses 20 starts, 12 for one reason and 8 for another
- **THEN** it runs no more starts, and its error is one line with both reasons and the counts 12 and 8

### Requirement: REQ-GOV-034 Fewer pushes
For a branch with an open pull request, `CLAUDE.md` SHALL tell an agent to push at a stop for the owner and not after each task. It SHALL also tell the agent not to push while CI runs. A push that an agent on another machine waits for is allowed.

Refs: REQ-GOV-005, REQ-VER-005, ADR-016

#### Scenario: SCN-GOV-034-1 The rule
- **WHEN** an agent reads the workflow section of `CLAUDE.md`
- **THEN** it finds both rules

### Requirement: REQ-GOV-035 Upgrade in the middle of the work
A test SHALL open a project that release 0.8.0 left, at each recorded moment of one change. `next` SHALL give what 0.8.0 gave there, and the test SHALL name the requirement behind each difference. From each moment between the proposal and the archive, the test SHALL act on `next` until the archive. It SHALL need no network and no old release. `scripts/record-upgrade.sh <version>` SHALL record the moments of a release.

Refs: ADR-016, REQ-LOOP-001, REQ-LOOP-042

#### Scenario: SCN-GOV-035-1 The next action
- **WHEN** the test unpacks each recorded moment and runs `next --json`
- **THEN** `action`, `state`, `task`, and `human` equal the recorded values. Only the moment with a proposal and no other plan file differs, because the plan question comes earlier (REQ-LOOP-042)

#### Scenario: SCN-GOV-035-2 The rest of the work
- **WHEN** the test acts on each `next` from a moment between the proposal and the approved archive
- **THEN** the change reaches the archive, the main spec holds its new text, and `check --strict` exits 0

#### Scenario: SCN-GOV-035-3 The recorded states
- **WHEN** the test reads the recorded values
- **THEN** they hold a plan question, a started task, a failed Verify, a question on a task, stale evidence, and an approved archive

### Requirement: REQ-GOV-036 Compatibility promise
`docs/compatibility.md` SHALL hold the compatibility promise for the `--json` output, the exit codes, the config keys, and the `After:` line. It SHALL name the first version, the commands that the promise covers, and the commands that it leaves out. It SHALL say which changes a 1.x release can make, and how a client reads the version. The reference SHALL link to it.

Refs: ADR-016, REQ-CLI-002

#### Scenario: SCN-GOV-036-1 The page and the record agree
- **WHEN** a reader opens `docs/compatibility.md`
- **THEN** its tables name each command and each config key of the record and no other, and the version 1.0.0

#### Scenario: SCN-GOV-036-2 A link
- **WHEN** a reader opens `docs/reference.md`
- **THEN** it links to `docs/compatibility.md`

### Requirement: REQ-GOV-037 Compatibility record
`tests/fixtures/compatibility/record.json` SHALL list what the promise covers. For each covered command it holds the flags, the exit codes, and the JSON fields with their types. It also holds the actions of `next`, the rules of `check`, the config keys with their defaults, and the forms of the `After:` line. A test SHALL compare the record with the CLI. A removal and an addition both fail until the record changes.

Refs: ADR-016, REQ-GOV-036

#### Scenario: SCN-GOV-037-1 JSON fields
- **WHEN** the test runs each covered command on sample projects
- **THEN** each printed field and its type is in the record. Each object holds the fields that the record does not mark as optional. The runs print each recorded field at least once

#### Scenario: SCN-GOV-037-2 Flags and exit codes
- **WHEN** the test reads the flags and the help page of each command
- **THEN** a covered command has the recorded flags and exit codes. Each other command is in the list that the promise leaves out

#### Scenario: SCN-GOV-037-3 Actions and rules
- **WHEN** the test reads the actions of `next` and the rules of `check`
- **THEN** both equal the record, and a new action or a new hard rule fails the test

#### Scenario: SCN-GOV-037-4 Config keys
- **WHEN** the test loads a config file that sets each recorded key to a value other than its default
- **THEN** the config holds each value, and an empty file gives the recorded defaults

#### Scenario: SCN-GOV-037-5 After lines
- **WHEN** the test reads each recorded `After:` line
- **THEN** a valid form gives the recorded items, and an invalid form gives none
