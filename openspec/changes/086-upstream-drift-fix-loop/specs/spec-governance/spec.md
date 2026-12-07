## ADDED Requirements

### Requirement: REQ-GOV-028 Drift fix workflow bounds
`drift-fix.yml` SHALL start on a failed `upstream` run or on `workflow_dispatch` with a version. Every job SHALL skip unless the repo variable `DRIFT_FIX_ENABLED` is `true`. It SHALL run at most once per upstream version. Each job SHALL have `timeout-minutes: 30`. `ci.yml` and `ci:local` SHALL NOT run it.

Refs: ADR-015, REQ-GOV-025

#### Scenario: SCN-GOV-028-1 Triggers and kill switch
- **WHEN** the test reads `.github/workflows/drift-fix.yml`
- **THEN** it has `workflow_run` on `upstream` with `types: [completed]`, a `workflow_dispatch` input `version`, and each job has an `if:` that holds `vars.DRIFT_FIX_ENABLED == 'true'`

#### Scenario: SCN-GOV-028-2 One run per version and time limits
- **WHEN** the test reads `.github/workflows/drift-fix.yml`
- **THEN** a cache key holds the resolved version, each job has `timeout-minutes: 30`, and `ci.yml`, `scripts/ci-local.sh`, and `package.json` do not name `drift-fix`

### Requirement: REQ-GOV-029 Agent job with no write access
The `reproduce` job SHALL run the compare scripts with no LLM and save their output as an artifact. The `agent` job SHALL read only that artifact and the repository. It SHALL hold `contents: read` and no other permission. It SHALL cap the agent at 30 turns. It SHALL upload a patch, a run record, and a diagnosis as artifacts.

Refs: ADR-015, REQ-GOV-022, REQ-GOV-023

#### Scenario: SCN-GOV-029-1 Least privilege
- **WHEN** the test reads the `agent` job of `.github/workflows/drift-fix.yml`
- **THEN** its permissions are `contents: read` only, it names one model secret, it holds no `GITHUB_TOKEN` with write scope, and its turn limit is 30 or less

#### Scenario: SCN-GOV-029-2 Input from the reproduce job
- **WHEN** the test reads `.github/workflows/drift-fix.yml`
- **THEN** the `reproduce` job runs each `--compare --version` script and `scripts/upstream-check.mjs`, and the `agent` job has `needs: reproduce` and downloads its artifact

### Requirement: REQ-GOV-030 Patch guard and draft pull request
`scripts/drift-guard.mjs` SHALL reject a patch that edits a golden, a workflow, an ADR, `package.json` version, or deletes a test. The `propose` job SHALL run no LLM. It SHALL apply an accepted patch on a new branch, run `bun run ci:local`, and open a draft pull request only on exit 0. On a rejection or a failure it SHALL comment the diagnosis on the `upstream-drift` issue.

Refs: ADR-015, REQ-GOV-025

#### Scenario: SCN-GOV-030-1 Guard rejects protected paths
- **WHEN** `scripts/drift-guard.mjs` reads a patch that edits `tests/fixtures/parity-golden/` or `.github/workflows/`
- **THEN** it exits 1 and names each rejected path

#### Scenario: SCN-GOV-030-2 Guard accepts a source fix
- **WHEN** `scripts/drift-guard.mjs` reads a patch that edits only `src/` and adds a test under `tests/`
- **THEN** it exits 0 and prints nothing

#### Scenario: SCN-GOV-030-3 Draft only after the gate
- **WHEN** the test reads the `propose` job of `.github/workflows/drift-fix.yml`
- **THEN** it runs the guard, then `bun run ci:local`, then creates a pull request with `draft: true`, and it has a failure step that comments on the `upstream-drift` issue

### Requirement: REQ-GOV-031 Run record and eval set
Each agent run SHALL write a JSON run record with the version, harness, model, turns, cost in USD, duration, and outcome. The pull request body or the issue comment SHALL hold it. `scripts/drift-eval.mjs` SHALL run the cases of `bench/drift/` and report pass rate, rejected patches, and cost per case. It SHALL run on demand only.

Refs: ADR-015, REQ-STAT-006

#### Scenario: SCN-GOV-031-1 Run record fields
- **WHEN** the test validates a sample run record against `schemas/drift-run.schema.json`
- **THEN** it holds `version`, `harness`, `model`, `turns`, `cost_usd`, `duration_s`, and `outcome`, and `outcome` is one of `pr`, `diagnosis`, `rejected`, or `failed`

#### Scenario: SCN-GOV-031-2 Eval cases from goldens
- **WHEN** the test reads `bench/drift/`
- **THEN** each case names a golden file, a drift to inject, and an expected outcome, and `scripts/drift-eval.mjs --dry-run` lists every case with no LLM call
