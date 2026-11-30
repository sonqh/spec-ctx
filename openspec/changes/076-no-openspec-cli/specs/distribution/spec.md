## ADDED Requirements

### Requirement: REQ-DIST-020 No OpenSpec process
spec-ctx SHALL start no OpenSpec process and read no OpenSpec command from the environment. `SPECCTX_OPENSPEC` SHALL have no effect. A `spec-ctx.toml` with `[gate] openspec` SHALL load with any value of the key. `gate` SHALL then print `note: [gate] openspec has no effect. Remove the key.` on stderr and keep stdout and `--json` as they are.

Refs: ADR-011, REQ-DIST-002, REQ-CLI-004

#### Scenario: SCN-DIST-020-1 Env var has no effect
- **WHEN** `SPECCTX_OPENSPEC` names a script that writes a marker file under a temp dir. Then `init`, `new change`, `context <task>`, `next`, `check --strict`, `gate --strict`, and `archive -y` run in that order
- **THEN** the marker file does not exist and each command gives the same exit code and output as with the variable unset

#### Scenario: SCN-DIST-020-2 Legacy key
- **WHEN** `spec-ctx.toml` holds `[gate] openspec = 5` and `gate` runs, then runs with `--json`
- **THEN** both runs load the config. The first prints the note on stderr and nothing about it on stdout. The JSON equals the JSON of a config with no key

#### Scenario: SCN-DIST-020-3 No process in src
- **WHEN** the test searches `src/` for `fission-ai`, `SPECCTX_OPENSPEC`, and `openspecCommand`, and for a spawn of any command but `git` and `sh`
- **THEN** it finds none

## MODIFIED Requirements

### Requirement: REQ-DIST-002 Config file and init
`spec-ctx.toml` SHALL hold `scan`, `ids`, `bundle`, `verify`, `gate.markdown`, `loop`. Absent keys default. `init` SHALL write a commented default, `test/**` or `lib/**` if only that dir exists, its four `.gitignore` lines, and any missing `openspec/specs/`, `openspec/changes/archive/`, `openspec/config.yaml`. `--schema` adds the schema, `--skills` the skills, `--all` both. It keeps `spec-ctx.toml` and, without `--force`, changed files.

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
- **WHEN** `spec-ctx.toml` sets `[gate] markdown = ["docs/*.md"]`
- **THEN** `gate` lints only the files under `docs/`, and a project without the key lints no file. `init` writes `markdown = []` with a comment that says how to turn the lint on

#### Scenario: SCN-DIST-002-6 Gitignore lines
- **WHEN** `init` runs in a project whose `.gitignore` lacks `.ctx/index.json`, `adopt-report.md`, `.ctx/current.json`, and `.ctx/gate-log.jsonl`, or has no `.gitignore`
- **THEN** the file ends with a `# spec-ctx` comment and the four lines, the output has `wrote .gitignore (4 lines)`, and a second run prints `kept .gitignore` and leaves the file byte-identical

#### Scenario: SCN-DIST-002-7 Ignored skills dir
- **WHEN** `.gitignore` has a line `.claude/` and `init --skills` writes the skills
- **THEN** the output has one line `note: .gitignore ignores .claude/. The skills under .claude/ stay out of git.` (REQ-DIST-018)

#### Scenario: SCN-DIST-002-8 Test and code dirs
- **WHEN** `init` runs in a project with `test/` and `lib/` at the root and no `tests/` or `src/`
- **THEN** `spec-ctx.toml` has `tests = ["test/**"]` and `code = ["lib/**"]`, each with its comment above, and a project with `tests/` and `src/` gets `tests/**` and `src/**`

#### Scenario: SCN-DIST-002-9 OpenSpec command
- **WHEN** `spec-ctx.toml` has no `[gate] openspec` key
- **THEN** the key reads `npx -y @fission-ai/openspec@latest` with a comment above it, `gate` runs that command for `openspec validate`, and a value that is not a string exits 2 with `gate.openspec`

#### Scenario: SCN-DIST-002-10 Pinned OpenSpec version
- **WHEN** `init` writes `spec-ctx.toml` and `npx -y @fission-ai/openspec@latest --version` prints `1.15.0`
- **THEN** the file has `openspec = "npx -y @fission-ai/openspec@1.15.0"`, a failed or timed out command writes `@latest` and prints `note: could not read the OpenSpec version. [gate] openspec uses @latest.`, and the env var `SPECCTX_OPENSPEC` at init time is written as it is

#### Scenario: SCN-DIST-002-11 Loop keys
- **WHEN** `spec-ctx.toml` has no `[loop]` section, or `init` writes the file
- **THEN** `loadConfig` gives `max_attempts: 3` and `archive: "ask"`. The written file has both keys under `[loop]` with a comment above each, and 15 keys in all

#### Scenario: SCN-DIST-002-12 No OpenSpec command
- **WHEN** `spec-ctx.toml` has `[gate] openspec = "x"`, or no such key, and the shell sets `SPECCTX_OPENSPEC`
- **THEN** `loadConfig` succeeds with any value of the key, `gate` starts no process for it, and `init` writes no `openspec` key

#### Scenario: SCN-DIST-002-13 Init starts no process
- **WHEN** `init` runs in an empty folder with a recording `npx` first on the PATH
- **THEN** the recording file does not exist, `spec-ctx.toml` has no `openspec` key, the output has no line about the OpenSpec version, and `openspec/specs/`, `openspec/changes/archive/`, and `openspec/config.yaml` exist

### Requirement: REQ-DIST-016 Child environment under npx
A child that may run `npx` SHALL get a copy of the environment without `npm_config_package` and `npm_config_call`. One pure function SHALL make the copy. It applies to the Verify runner, also for an env that a caller passes. Every other variable stays. The git spawns of `gate --rerun` SHALL not change.

Refs: REQ-DIST-002, REQ-CLI-004, REQ-LOOP-023, REQ-VER-001

#### Scenario: SCN-DIST-016-1 Gate under nested npx
- **WHEN** the environment holds `npm_config_package` and `npm_config_call`, and a recording `npx` is first on the PATH
- **THEN** `gate --strict` prints `validate: ok (strict)`, exits 0, and the recording file does not exist
#### Scenario: SCN-DIST-016-2 Init probe under nested npx
- **WHEN** `init` runs with both variables in its environment and a recording `npx` first on the PATH
- **THEN** the recording file does not exist and the output has no `note:` line
#### Scenario: SCN-DIST-016-3 Status probe under nested npx
- **WHEN** the environment holds both variables and a recording `npx` is first on the PATH. Then `next` runs
- **THEN** `next` returns the planning state and the recording file does not exist, because `next` starts no OpenSpec process
#### Scenario: SCN-DIST-016-4 Verify under nested npx
- **WHEN** the environment holds both variables and a Verify command is `test -z "$npm_config_package" && test -z "$npm_config_call"`
- **THEN** the Verify runner reports exit 0, with no env passed and with an env passed that holds both variables

#### Scenario: SCN-DIST-016-5 The helper
- **WHEN** the helper gets an object with the two variables, `npm_command`, and `PATH`
- **THEN** the result lacks the two variables, keeps `npm_command` and `PATH` with the same values, and the input object keeps every key

### Requirement: REQ-DIST-005 GitHub Action
`action.yml` at the repo root SHALL run `specctx gate`, which covers `check`, both linters on the configured markdown paths, and the native validate. Inputs: `version` (default latest), `strict` (default true), `markdown`, `specctx`, `rerun`, `base`. The action SHALL hold no gate logic of its own beyond choosing the `specctx` command and its flags.

Refs: REQ-GOV-003, REQ-CLI-004, REQ-DIST-010

#### Scenario: SCN-DIST-005-1 Action on agentrc
- **WHEN** agentrc CI uses `sonqh/spec-ctx@v0`
- **THEN** the job runs the three checks and passes on a clean tree
