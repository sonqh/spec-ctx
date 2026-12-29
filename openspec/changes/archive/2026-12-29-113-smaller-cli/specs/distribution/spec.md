## MODIFIED Requirements

### Requirement: REQ-DIST-002 Config file and init
`spec-ctx.toml` SHALL hold `scan`, `ids`, `bundle`, `verify`, `gate`, `loop`. Absent keys default. `init` SHALL write a commented default, `test/**` or `lib/**` if only that dir exists, its five `.gitignore` lines, and any missing `openspec/specs/`, `openspec/changes/archive/`, `openspec/config.yaml`. `--schema` adds the schema, `--skills` the skills, `--all` both. It keeps `spec-ctx.toml` and, without `--force`, changed files.

Refs: ADR-001, ADR-006, REQ-SCH-003, REQ-SKL-002

#### Scenario: SCN-DIST-002-1 Defaults
- **WHEN** no `spec-ctx.toml` exists
- **THEN** `build` scans the default paths

#### Scenario: SCN-DIST-002-2 Init
- **WHEN** `specctx init` runs in an empty project
- **THEN** `spec-ctx.toml` exists with a comment above every key

#### Scenario: SCN-DIST-002-3 Init all
- **WHEN** `specctx init --all` runs in an empty folder
- **THEN** the config, the schema, and the skills exist and `specctx status` exits 0

#### Scenario: SCN-DIST-002-4 Existing files stay
- **WHEN** `spec-ctx.toml` and one skill file exist with other content and `init --all` runs without `--force`
- **THEN** it exits 0, both files keep their bytes, the output lists both as kept, the missing files exist, and the `next:` line names `--force`

#### Scenario: SCN-DIST-002-5 Gate globs
- **WHEN** `init` writes `spec-ctx.toml`, or an older file has `markdown = []` or a list of globs under `[gate]`
- **THEN** the new file has no `markdown` key, and the older file loads with no error

#### Scenario: SCN-DIST-002-6 Gitignore lines
- **WHEN** `init` runs in a project whose `.gitignore` lacks `.ctx/index.json`, `adopt-report.md`, `.ctx/current.json`, `.ctx/gate-log.jsonl`, and `.ctx/handoff.md`, or has no `.gitignore`
- **THEN** the file ends with a `# spec-ctx` comment and the five lines, the output has `wrote .gitignore (5 lines)`, and a second run prints `kept .gitignore` and leaves the file byte-identical

#### Scenario: SCN-DIST-002-7 Ignored skills dir
- **WHEN** `.gitignore` has a line `.claude/` and `init --skills` writes the skills
- **THEN** the output has one line `note: .gitignore ignores .claude/. The skills under .claude/ stay out of git.` (REQ-DIST-018)

#### Scenario: SCN-DIST-002-8 Test and code dirs
- **WHEN** `init` runs in a project with `test/` and `lib/` at the root and no `tests/` or `src/`
- **THEN** `spec-ctx.toml` has `tests = ["test/**"]` and `code = ["lib/**"]`, each with its comment above, and a project with `tests/` and `src/` gets `tests/**` and `src/**`

#### Scenario: SCN-DIST-002-11 Loop keys
- **WHEN** `spec-ctx.toml` has no `[loop]` section, or `init` writes the file
- **THEN** `loadConfig` gives `max_attempts: 3` and `archive: "ask"`. The written file has both keys under `[loop]` with a comment above each, and 16 keys in all

#### Scenario: SCN-DIST-002-12 No OpenSpec command
- **WHEN** `init` writes `spec-ctx.toml` in an empty project, `SPECCTX_OPENSPEC` is unset, and `gate` runs
- **THEN** the file has no `openspec` key and `gate` starts no process for OpenSpec

#### Scenario: SCN-DIST-002-13 Init starts no process
- **WHEN** `init` runs in an empty folder with a recording `npx` first on the PATH
- **THEN** the recording file does not exist, `spec-ctx.toml` has no `openspec` key, the output has no line about the OpenSpec version, and `openspec/specs/`, `openspec/changes/archive/`, and `openspec/config.yaml` exist

### Requirement: REQ-DIST-005 GitHub Action
`action.yml` at the repo root SHALL run `specctx gate`, which covers `check` and the native validate. Inputs: `version` (default latest), `strict` (default true), `specctx`, `rerun`, `base`. The action SHALL hold no gate logic of its own beyond choosing the `specctx` command and its flags.

Refs: REQ-GOV-003, REQ-CLI-004, REQ-DIST-010

#### Scenario: SCN-DIST-005-1 Action on agentrc
- **WHEN** agentrc CI uses `sonqh/spec-ctx@v0`
- **THEN** the job runs both checks and passes on a clean tree

### Requirement: REQ-DIST-010 Action rerun inputs
The action SHALL take `rerun` (default `false`) and `base` (default empty). With `rerun` set to `true`, `action/run.sh` SHALL run `gate --rerun` and no other gate step. It adds `--base <value>` when `base` has a value and `--strict` when `strict` is true. With `rerun` not `true`, the command line stays as before.

Refs: REQ-DIST-005, REQ-CLI-009

#### Scenario: SCN-DIST-010-1 Rerun command line
- **WHEN** `run.sh` runs in a temp git repo with `INPUT_RERUN=true` and `INPUT_BASE=origin/main`
- **THEN** the recorded call is `gate --strict --rerun --base origin/main` with no `--markdown`

#### Scenario: SCN-DIST-010-2 Default command line
- **WHEN** `run.sh` runs with `INPUT_RERUN=false` and `INPUT_BASE=origin/main`
- **THEN** the recorded call is `gate --strict`, and it has no `--markdown`, no `--rerun`, and no `--base`
