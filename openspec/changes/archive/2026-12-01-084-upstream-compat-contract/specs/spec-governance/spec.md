## ADDED Requirements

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
- **THEN** it exits 1, prints one line that names the case, and writes no file. In the replay set only, a case of `known-diffs.json` gives no line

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

## MODIFIED Requirements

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
