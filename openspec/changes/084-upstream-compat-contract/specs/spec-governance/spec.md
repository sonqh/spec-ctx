## ADDED Requirements

### Requirement: REQ-GOV-021 Upstream contract items
`docs/upstream.md` SHALL list the seven contract items of ADR-014. Each item names the test that enforces it now and the check of the weekly workflow. C1 adopt output validates. C2 verdicts equal. C3 archive bytes equal. C4 `new change` trees equal. C5 no writer emits rejected grammar. C6 IDs sit in header text. C7 no extra config key.

Refs: ADR-014, REQ-GOV-017

#### Scenario: SCN-GOV-021-1 Seven items with their checks
- **WHEN** the test reads `docs/upstream.md`
- **THEN** it holds a row for each of C1 to C7. Each row names a test file under `tests/` and a check of the weekly workflow, and each named file exists

#### Scenario: SCN-GOV-021-2 C5 and C7 name their writers
- **WHEN** the test reads the rows of C5 and C7 in `docs/upstream.md`
- **THEN** C5 names `adopt`, `new change`, `archive`, and the `init` templates, and C7 names `config.yaml` and `.openspec.yaml`

### Requirement: REQ-GOV-022 Recorder compare mode
Each `scripts/record-*-goldens.mjs` SHALL accept `--compare --version <v>`. It SHALL run upstream at that version and diff the result against the stored goldens. It SHALL write no file, print one line per difference, and exit 1 on a difference. Known differences stay out. `--record` SHALL keep the pinned version. `SPECCTX_UPSTREAM_CMD` SHALL replace the `npx` call.

Refs: ADR-014, REQ-CHK-014, REQ-CLI-016, REQ-CLI-017

#### Scenario: SCN-GOV-022-1 Equal results write nothing
- **WHEN** a recorder runs `--compare --version 9.9.9` in a temp copy, and `SPECCTX_UPSTREAM_CMD` names a fake command that returns the stored result
- **THEN** it exits 0, the stored files keep their bytes, and the fake command logs the version 9.9.9

#### Scenario: SCN-GOV-022-2 A difference exits 1
- **WHEN** a recorder runs `--compare --version 9.9.9` and the fake command returns a result that differs in one case
- **THEN** it exits 1, prints one line that names the case, and writes no file. In the replay set, a case of `known-diffs.json` gives no line

#### Scenario: SCN-GOV-022-3 Record keeps the pin
- **WHEN** the test reads the four recorder scripts
- **THEN** each holds the pinned `@fission-ai/openspec@2.2.0` for `--record`, and `--compare` takes its version only from `--version`

### Requirement: REQ-GOV-023 Run check of C1, C5, and C7
`scripts/upstream-check.mjs --version <v>` SHALL run `adopt`, `new change`, `init`, and `archive` on fixture repos in a temp dir. Then it SHALL run upstream `validate --all --strict` and `status --change` there. It SHALL exit 1 and name the file when upstream rejects a tree. It SHALL write only under the temp dir.

Refs: ADR-014, REQ-GOV-022

#### Scenario: SCN-GOV-023-1 Upstream accepts the trees
- **WHEN** `scripts/upstream-check.mjs --version 9.9.9` runs with `SPECCTX_UPSTREAM_CMD` set to a fake command that exits 0
- **THEN** it exits 0, it ran `adopt`, `new change`, `init`, and `archive` first, and the fake command saw `validate --all --strict`

#### Scenario: SCN-GOV-023-2 Upstream rejects a tree
- **WHEN** the fake command exits 1 and prints an error that names a spec file
- **THEN** `scripts/upstream-check.mjs` exits 1, prints that file name, and leaves no file outside the temp dir

### Requirement: REQ-GOV-024 Config key set
`scripts/upstream-keys.json` SHALL list the keys of `config.yaml` and `.openspec.yaml` that upstream defines. A test SHALL run `init` and `new change` in a temp dir and fail when a written key is not in the list. The list changes only with a note in the verification record.

Refs: ADR-014, REQ-GOV-021

#### Scenario: SCN-GOV-024-1 Written keys match the list
- **WHEN** the test runs `init --all` and `new change` in a temp dir
- **THEN** each key of `config.yaml` and `.openspec.yaml` is in `scripts/upstream-keys.json`

#### Scenario: SCN-GOV-024-2 An extra key fails
- **WHEN** the test checks the written keys against the list with one key removed
- **THEN** the check names the removed key as not defined upstream

### Requirement: REQ-GOV-025 Weekly upstream workflow
`.github/workflows/upstream.yml` SHALL run each week and on `workflow_dispatch`, for the floor 2.2.0 and npm `latest`. It SHALL run the compare mode of the four recorders and `scripts/upstream-check.mjs`. It SHALL grant `contents: read` and `issues: write`. No required check, `ci.yml`, or `ci:local` SHALL run it.

Refs: ADR-014, REQ-GOV-015, REQ-GOV-022, REQ-GOV-023

#### Scenario: SCN-GOV-025-1 Triggers, matrix, and permissions
- **WHEN** the test reads `.github/workflows/upstream.yml`
- **THEN** it has a `schedule` cron, `workflow_dispatch`, the version 2.2.0, `latest`, `contents: read`, and `issues: write`, and each `uses:` names a major version

#### Scenario: SCN-GOV-025-2 Kept out of the default path
- **WHEN** the test reads `ci.yml`, `scripts/ci-local.sh`, and `package.json`
- **THEN** none names `upstream.yml`, `upstream-check`, or `--compare`

### Requirement: REQ-GOV-026 Drift issue and early stop
The workflow SHALL resolve `latest` with `npm view` and skip the `latest` job when it equals the floor or a version that passed before. A cache key holds each passed version. On a failure it SHALL open or update one open issue labeled `upstream-drift` in this repository. It SHALL post nowhere else.

Refs: ADR-014, REQ-GOV-025

#### Scenario: SCN-GOV-026-1 Early stop and one issue
- **WHEN** the test reads `.github/workflows/upstream.yml`
- **THEN** it holds `npm view @fission-ai/openspec version`, a cache key for a passed version, the label `upstream-drift`, and `github.repository` as the only issue target

#### Scenario: SCN-GOV-026-2 Failure opens or updates the issue
- **WHEN** the test reads the failure step of `.github/workflows/upstream.yml`
- **THEN** it runs only when a job failed. It lists the open issues with the label first. It comments on one when it exists, and otherwise creates one with the label

### Requirement: REQ-GOV-027 Page for a repo with both CLIs
`docs/upstream.md` SHALL say what each CLI does, which commands overlap (`archive`, `new change`, `validate`), the `[gate] openspec` opt in, that OpenSpec is the authority on the grammar, and how to report drift. The reference and the README documentation list SHALL link it. It SHALL follow REQ-GOV-020.

Refs: ADR-014, REQ-GOV-020, REQ-DIST-022

#### Scenario: SCN-GOV-027-1 Page content
- **WHEN** the test reads `docs/upstream.md`
- **THEN** it names `archive`, `new change`, `validate`, `[gate] openspec`, `upstream-drift`, and says that OpenSpec is the authority on the grammar

#### Scenario: SCN-GOV-027-2 Links and wording
- **WHEN** the test reads `docs/reference.md`, `README.md`, and `docs/upstream.md`
- **THEN** the first two link `docs/upstream.md`, and the page holds none of `needs no OpenSpec`, `official`, `endorsed`, and `supported by OpenSpec`

## MODIFIED Requirements

### Requirement: REQ-GOV-015 No OpenSpec CLI in CI
`scripts/no-openspec.sh` SHALL set up a shim directory with `openspec` and `npx`. A call to `openspec`, or to `npx` with `openspec` or `fission-ai` in its arguments, SHALL write a marker and exit 127. `scripts/ci-local.sh` and `ci.yml` SHALL put it first on the PATH before the tests. They SHALL assert no marker after. No other file SHALL run OpenSpec but the four `scripts/record-*-goldens.mjs`, `scripts/upstream-check.mjs`, and `upstream.yml`.

Refs: ADR-011, REQ-GOV-004, REQ-DIST-021

#### Scenario: SCN-GOV-015-1 Clean run
- **WHEN** `bash scripts/ci-local.sh` runs its steps with the shim first on the PATH
- **THEN** no marker file exists after the last step and the script exits 0

#### Scenario: SCN-GOV-015-2 A call is caught
- **WHEN** `bash scripts/no-openspec.sh selftest` calls `npx -y @fission-ai/openspec@latest` and `openspec`, and a plain `npx --version`
- **THEN** it uses its own temp shim and marker directories. The two OpenSpec calls write markers and exit 127. The plain call passes through. The script exits 0

#### Scenario: SCN-GOV-015-3 Wired into CI
- **WHEN** the test reads `scripts/ci-local.sh`, `.github/workflows/ci.yml`, `tests/`, and `scripts/`
- **THEN** both files name `scripts/no-openspec.sh`, and no other file runs `npx` or `openspec` against OpenSpec except the four recorder scripts, `scripts/upstream-check.mjs`, and `.github/workflows/upstream.yml`
