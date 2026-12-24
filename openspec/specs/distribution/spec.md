# distribution Specification

## Purpose
How spec-ctx is configured, built, and run on a user's machine.

## Requirements

### Requirement: REQ-DIST-001 Runtime compatibility
The published package SHALL run on Node 22 with `node dist/cli.js` and no build step. Source SHALL use only APIs that Node 22 provides. CI SHALL run the test suite on Bun and on Node 22. `bun build --compile` SHALL produce a working single binary.

Refs: ADR-001

#### Scenario: SCN-DIST-001-1 Node run
- **WHEN** `node dist/cli.js --version` runs after `bun run build`
- **THEN** it prints the version and exits 0

#### Scenario: SCN-DIST-001-2 No Bun global
- **WHEN** the source is searched for `Bun.`
- **THEN** there are no matches outside `scripts/`

### Requirement: REQ-DIST-002 Config file and init
`spec-ctx.toml` SHALL hold `scan`, `ids`, `bundle`, `verify`, `gate.markdown`, `loop`. Absent keys default. `init` SHALL write a commented default, `test/**` or `lib/**` if only that dir exists, its five `.gitignore` lines, and any missing `openspec/specs/`, `openspec/changes/archive/`, `openspec/config.yaml`. `--schema` adds the schema, `--skills` the skills, `--all` both. It keeps `spec-ctx.toml` and, without `--force`, changed files.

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
- **THEN** `loadConfig` gives `max_attempts: 3` and `archive: "ask"`. The written file has both keys under `[loop]` with a comment above each, and 15 keys in all

#### Scenario: SCN-DIST-002-12 No OpenSpec command
- **WHEN** `init` writes `spec-ctx.toml` in an empty project, `SPECCTX_OPENSPEC` is unset, and `gate` runs
- **THEN** the file has no `openspec` key and `gate` starts no process for OpenSpec

#### Scenario: SCN-DIST-002-13 Init starts no process
- **WHEN** `init` runs in an empty folder with a recording `npx` first on the PATH
- **THEN** the recording file does not exist, `spec-ctx.toml` has no `openspec` key, the output has no line about the OpenSpec version, and `openspec/specs/`, `openspec/changes/archive/`, and `openspec/config.yaml` exist

### Requirement: REQ-DIST-003 Golden harness
`tests/parity/run.sh` SHALL run the TypeScript engine on `tests/fixtures/parity-repo/` for `build`, `status`, `query push main`, `related REQ-APPLY-005`, `bundle REQ-APPLY-001 --budget 3000`, `check`, `check --strict`. It SHALL diff each output and the index against the recorded goldens under `tests/fixtures/parity-golden/` and exit 1 on any difference. `run.sh --record` SHALL rewrite the goldens. The goldens were recorded from the Python engine before its removal.

#### Scenario: SCN-DIST-003-1 Green parity
- **WHEN** `tests/parity/run.sh` runs
- **THEN** it prints `parity: 7 commands identical` and exits 0

#### Scenario: SCN-DIST-003-2 Drift is caught
- **WHEN** the bundle order changes in the engine
- **THEN** `tests/parity/run.sh` exits 1 and names `bundle`

### Requirement: REQ-DIST-004 Publish and binaries
The `release` workflow SHALL run on push to `main`. It SHALL read `version` from `package.json`. When `spec-ctx@<version>` is not on npm, it SHALL publish with `NPM_TOKEN`, create the tag `v<version>` on that commit, and move the tag `v<major>` to it. It SHALL attach `bun build --compile` binaries for linux x64, darwin arm64, and darwin x64 to the GitHub release. When the version is on npm, it SHALL exit 0 and publish nothing.

Refs: ADR-001, REQ-GOV-007

#### Scenario: SCN-DIST-004-1 npx works
- **WHEN** `npx spec-ctx@<version> --version` runs on a clean machine with Node 22
- **THEN** it prints the version

#### Scenario: SCN-DIST-004-2 Binary works
- **WHEN** the linux x64 binary runs `--version`
- **THEN** it prints the version

#### Scenario: SCN-DIST-004-3 Same version twice
- **WHEN** a push to `main` lands and `package.json` holds a version that npm already has
- **THEN** the workflow prints `spec-ctx@<version> is on npm. Nothing to publish.` and exits 0

#### Scenario: SCN-DIST-004-4 Tags from the workflow
- **WHEN** the workflow publishes `0.1.0`
- **THEN** the tags `v0.1.0` and `v0` point at the published commit

### Requirement: REQ-DIST-005 GitHub Action
`action.yml` at the repo root SHALL run `specctx gate`, which covers `check`, both linters on the configured markdown paths, and the native validate. Inputs: `version` (default latest), `strict` (default true), `markdown`, `specctx`, `rerun`, `base`. The action SHALL hold no gate logic of its own beyond choosing the `specctx` command and its flags.

Refs: REQ-GOV-003, REQ-CLI-004, REQ-DIST-010

#### Scenario: SCN-DIST-005-1 Action on agentrc
- **WHEN** agentrc CI uses `sonqh/spec-ctx@v0`
- **THEN** the job runs the three checks and passes on a clean tree

### Requirement: REQ-DIST-006 agentrc migration
agentrc SHALL run on the published package: `spec-ctx.toml` present, `tools/ctx/` removed, hooks and CI call `specctx`, evidence backfilled with `--manual "migrated"` for archived tasks. `specctx check --strict` SHALL pass there.

#### Scenario: SCN-DIST-006-1 agentrc green
- **WHEN** agentrc CI runs after the migration commit
- **THEN** the `specs` job passes with `specctx`

### Requirement: REQ-DIST-007 Python engine removed
After REQ-DIST-006 holds, `tools/ctx/` and the Python oracle run in `tests/parity/run.sh` SHALL be removed from this repo. The goldens stay. The hooks SHALL call `specctx` only. `CLAUDE.md` and `DELEGATION.md` SHALL no longer name the Python engine.

Refs: ADR-001

#### Scenario: SCN-DIST-007-1 No python left
- **WHEN** `src/`, `tests/`, `scripts/`, `skills/`, `schemas/`, `.githooks/`, `.github/`, `CLAUDE.md`, `README.md`, and `DELEGATION.md` are searched for `ctx.py`
- **THEN** there are no matches

### Requirement: REQ-DIST-008 Install from git before publish
`package.json` SHALL have a `prepare` script that builds `dist/` with Node only, so `npx -y github:sonqh/spec-ctx#<ref> --version` works without npm publish and without Bun. The action input `version` SHALL accept `github:sonqh/spec-ctx#<ref>` and pass it to `npx` unchanged. The README SHALL show both install forms until 1.0.

Refs: ADR-001, REQ-DIST-004

#### Scenario: SCN-DIST-008-1 npx from git
- **WHEN** `npx -y github:sonqh/spec-ctx#main --version` runs in a clean temp dir with Node 22 and no Bun
- **THEN** it prints the version and exits 0

#### Scenario: SCN-DIST-008-2 Action from git
- **WHEN** the action runs with `version: github:sonqh/spec-ctx#main`
- **THEN** it calls `npx -y github:sonqh/spec-ctx#main gate --strict`

### Requirement: REQ-DIST-009 Invalid config gives one line
A `spec-ctx.toml` that is not valid TOML SHALL give one line on stderr and exit 2 in every command that reads the config, `init` included. The line SHALL hold the file path and the parse error message. One shared function SHALL load the config for all of them. No command SHALL print a stack for it.

Refs: REQ-DIST-002, REQ-CLI-002

#### Scenario: SCN-DIST-009-1 Init
- **WHEN** `spec-ctx.toml` holds `ids = [` and `init --schema` runs
- **THEN** stderr is one line with the file path and the parse error. The exit code is 2 and no stack line shows

#### Scenario: SCN-DIST-009-2 Other commands
- **WHEN** the same file exists and `next`, `check`, and `adopt` run
- **THEN** each prints the same one line on stderr and exits 2

#### Scenario: SCN-DIST-009-3 Other config errors
- **WHEN** `spec-ctx.toml` holds `brackets = "yes"` under `[ids]` and `init --schema` runs
- **THEN** stderr is one line that names `ids.brackets` and the exit code is 2

### Requirement: REQ-DIST-010 Action rerun inputs
The action SHALL take `rerun` (default `false`) and `base` (default empty). With `rerun` set to `true`, `action/run.sh` SHALL run `gate --rerun` and no other gate step. It adds `--base <value>` when `base` has a value and `--strict` when `strict` is true. With `rerun` not `true`, the command line stays as before.

Refs: REQ-DIST-005, REQ-CLI-009

#### Scenario: SCN-DIST-010-1 Rerun command line
- **WHEN** `run.sh` runs in a temp git repo with `INPUT_RERUN=true` and `INPUT_BASE=origin/main`
- **THEN** the recorded call is `gate --strict --rerun --base origin/main` with no `--markdown`

#### Scenario: SCN-DIST-010-2 Default command line
- **WHEN** `run.sh` runs with `INPUT_RERUN=false` and `INPUT_BASE=origin/main`
- **THEN** the recorded call is the default gate with `--markdown`, and it has no `--rerun` and no `--base`

### Requirement: REQ-DIST-011 Event guard
`action/run.sh` SHALL exit 1 with one line and run no `specctx` command when `rerun` is `true` and `GITHUB_EVENT_NAME` is not `pull_request` or `push`. A Verify command is code from the pull request. `rerun` set to `false` SHALL not change for any event.

Refs: REQ-DIST-010

#### Scenario: SCN-DIST-011-1 Refused event
- **WHEN** `run.sh` runs with `GITHUB_EVENT_NAME=pull_request_target` and `INPUT_RERUN=true`
- **THEN** it exits 1, prints one line, and calls no `specctx` command

#### Scenario: SCN-DIST-011-2 Allowed events
- **WHEN** `run.sh` runs with `INPUT_RERUN=true` and the event is `pull_request` or `push`, then with the event `pull_request_target` and `INPUT_RERUN=false`
- **THEN** each run calls `specctx` and exits 0

#### Scenario: SCN-DIST-011-3 Other events refused
- **WHEN** `run.sh` runs with `INPUT_RERUN=true` and the event is `workflow_run`, `schedule`, or empty
- **THEN** each run exits 1, prints one line, and calls no `specctx` command

### Requirement: REQ-DIST-012 Rerun security boundary
The `## GitHub Action rerun` section of `docs/reference.md` SHALL state the security boundary of `rerun` as bullets, and the README SHALL link it. Use the `pull_request` and `push` events only. Never use `pull_request_target` or `workflow_run` with code from a pull request. Use read-only permissions and no secrets. A fork pull request needs the repository setting that asks for approval before a workflow runs. The job needs `fetch-depth: 0`.

Refs: REQ-DIST-010, REQ-DIST-011

#### Scenario: SCN-DIST-012-1 Boundary in the README
- **WHEN** a reader opens the `## GitHub Action rerun` section of `docs/reference.md`
- **THEN** it names `pull_request_target`, `workflow_run`, `contents: read`, secrets, the approval setting for fork pull requests, and `fetch-depth: 0`, and `README.md` links `docs/reference.md#github-action-rerun`

### Requirement: REQ-DIST-013 Skills refresh leaves other files alone
`init --skills` without `--schema`, in a project that has `spec-ctx.toml`, SHALL write only the skill folders. It SHALL NOT change `.gitignore`, with or without `--force`. Plain `init` keeps its `.gitignore` lines.

Refs: REQ-DIST-002

#### Scenario: SCN-DIST-013-1 Skills only refresh
- **WHEN** `init --skills --force` runs in a project that already has `spec-ctx.toml` and a `.gitignore` without `adopt-report.md`
- **THEN** the command writes the skill folders and `.gitignore` keeps its bytes

#### Scenario: SCN-DIST-013-2 Skills only without force
- **WHEN** `init --skills` runs in a project that already has `spec-ctx.toml` and a `.gitignore` without `adopt-report.md`
- **THEN** the command writes the missing skill files and `.gitignore` keeps its bytes

### Requirement: REQ-DIST-014 Plain descriptions in action.yml
No `description` value in `action.yml` SHALL hold `${{`, quoted or not. A `description` that holds `: ` SHALL be a quoted YAML string. `tests/action/selftest.sh` SHALL fail on a violation. A plain scalar with `: ` is not valid YAML, and the runner may evaluate an expression.

Refs: REQ-DIST-005, REQ-DIST-010

#### Scenario: SCN-DIST-014-1 Action file is clean
- **WHEN** the check runs on `action.yml`
- **THEN** no `description` holds `${{`, every `description` with `: ` has quotes, and the check exits 0

#### Scenario: SCN-DIST-014-2 Plain scalar fails
- **WHEN** the check runs on a copy where a `description` is `pass base: x` without quotes
- **THEN** it exits 1 and names the line

#### Scenario: SCN-DIST-014-3 Expression fails
- **WHEN** the check runs on a copy where a quoted `description` holds `${{ github.event.before }}`
- **THEN** it exits 1 and names the line

### Requirement: REQ-DIST-015 Init under npx
When the env var `npm_command` is `exec`, `init` SHALL write `[cli] run = "npx -y spec-ctx@<version>"` with a comment into a new `spec-ctx.toml`. In any other environment it SHALL write no `[cli]` section. An existing `spec-ctx.toml` keeps its bytes, with or without `--force`, so an existing `[cli] run` stays.

Refs: REQ-DIST-002, REQ-CLI-010

#### Scenario: SCN-DIST-015-1 Init under npx
- **WHEN** `init` runs with `npm_command=exec` in a project with no `spec-ctx.toml`
- **THEN** the file has a comment and `run = "npx -y spec-ctx@0.4.0"` under `[cli]`, `loadConfig` reads it, and the `next:` line of `init` starts with `npx -y spec-ctx@0.4.0`

#### Scenario: SCN-DIST-015-2 Init elsewhere
- **WHEN** `init` runs with `npm_command` unset, or set to `run-script`
- **THEN** `spec-ctx.toml` has no `[cli]` section and the default `specctx` applies

#### Scenario: SCN-DIST-015-3 Existing key stays
- **WHEN** `spec-ctx.toml` holds `[cli] run = "bunx spec-ctx"` and `init --all --force` runs with `npm_command=exec`
- **THEN** the file keeps its bytes and the `next:` line starts with `bunx spec-ctx`

### Requirement: REQ-DIST-016 Child environment under npx
A child that may run `npx` SHALL get a copy of the environment without `npm_config_package` and `npm_config_call`. One pure function SHALL make the copy. It applies to the Verify runner, also for an env that a caller passes. Every other variable stays. The git spawns of `gate --rerun` SHALL not change.

Refs: REQ-DIST-002, REQ-CLI-004, REQ-LOOP-023, REQ-VER-001

#### Scenario: SCN-DIST-016-1 Gate under nested npx
- **WHEN** the environment holds `npm_config_package` and `npm_config_call`, and a recording `npx` is first on the PATH
- **THEN** `gate --strict` prints `validate: ok (strict)`, exits 0, and the recording file does not exist
#### Scenario: SCN-DIST-016-2 Init under nested npx
- **WHEN** `init` runs with both variables in its environment and a recording `npx` first on the PATH
- **THEN** the recording file does not exist and the output has no `note:` line
#### Scenario: SCN-DIST-016-3 Next under nested npx
- **WHEN** the environment holds both variables and a recording `npx` is first on the PATH. Then `next` runs
- **THEN** `next` returns the planning state and the recording file does not exist, because `next` starts no OpenSpec process
#### Scenario: SCN-DIST-016-4 Verify under nested npx
- **WHEN** the environment holds both variables and a Verify command is `test -z "$npm_config_package" && test -z "$npm_config_call"`
- **THEN** the Verify runner reports exit 0, with no env passed and with an env passed that holds both variables

#### Scenario: SCN-DIST-016-5 The helper
- **WHEN** the helper gets an object with the two variables, `npm_command`, and `PATH`
- **THEN** the result lacks the two variables, keeps `npm_command` and `PATH` with the same values, and the input object keeps every key

### Requirement: REQ-DIST-017 Init names the next command
`init` SHALL read the specs without writing, with the adopt planner. When headers need an ID, it SHALL print `specs: <n> headers in <m> files need an ID (<k> capability codes). adopt --dry-run shows each one.` and end with `next: <run> adopt`. With none and an open task, it SHALL end with `next: <run> context <task>`. Otherwise it keeps `next: <run> status`. `--json` SHALL carry `needs_id` and `next`.

Refs: REQ-ADOPT-001, REQ-DIST-002, REQ-CLI-010

#### Scenario: SCN-DIST-017-1 Specs without IDs
- **WHEN** `init --all` runs on a copy of the no-ID fixture
- **THEN** the line before the last starts with `specs: 20 headers in 3 files need an ID (2 capability codes).` and the last line is `next: specctx adopt`

#### Scenario: SCN-DIST-017-2 Specs with IDs and an open task
- **WHEN** `init` runs on a project whose headers hold IDs and whose first open task is `001/1.1`
- **THEN** the last line is `next: specctx context 001/1.1` and no `specs:` line prints

#### Scenario: SCN-DIST-017-3 No open task
- **WHEN** `init` runs with no header to adopt and no open task, or on a spec file that repeats a header name
- **THEN** the last line is `next: specctx status`

#### Scenario: SCN-DIST-017-4 Json
- **WHEN** `init --json` runs on the no-ID fixture
- **THEN** the object has `needs_id` equal to 20 and `next` equal to `specctx adopt`, and `init` wrote no spec file

#### Scenario: SCN-DIST-017-5 Run prefix and a kept file
- **WHEN** `[cli] run` is set, or a changed file stays without `--force`
- **THEN** the `next:` line uses the prefix, and a kept changed file keeps its `init --all --force` line as the last line

### Requirement: REQ-DIST-018 Ignored agent folders
With or without `--skills`, `init` SHALL print one `note:` line when `.gitignore` ignores `.claude/` or `.agents/`. The line names each ignored folder and says that the skills under it stay out of git. It SHALL print no note when neither folder is ignored. A kept file or `nothing to do` run prints the note too.

Refs: REQ-DIST-002

#### Scenario: SCN-DIST-018-1 Claude folder without skills
- **WHEN** `.gitignore` has a line `.claude/` and `init` runs without `--skills`
- **THEN** the output has one line `note: .gitignore ignores .claude/. The skills under .claude/ stay out of git.`

#### Scenario: SCN-DIST-018-2 Both folders
- **WHEN** `.gitignore` has the lines `.claude/` and `.agents`
- **THEN** one note line names `.claude/` and `.agents/`, and `--json` lists that line once under `notes`

#### Scenario: SCN-DIST-018-3 No ignored folder
- **WHEN** `.gitignore` ignores neither folder
- **THEN** no `note:` line about `.gitignore` prints, with or without `--skills`

### Requirement: REQ-DIST-019 Executable alias
`package.json` SHALL map both `specctx` and `spec-ctx` under `bin` to `dist/cli.js`. A command that names the package name as the executable SHALL run the CLI.

Refs: REQ-DIST-004

#### Scenario: SCN-DIST-019-1 Both names run
- **WHEN** a test reads `bin` of `package.json` and runs `node <path> --version` for each name
- **THEN** `bin` maps `specctx` and `spec-ctx` to `dist/cli.js`, and both runs print the version of `package.json` and exit 0

### Requirement: REQ-DIST-021 Default gate starts no OpenSpec process
By default `gate` SHALL start no OpenSpec process. The native validate SHALL always run. `init` SHALL write no `openspec` key. Only `gate` SHALL read `[gate] openspec` and `SPECCTX_OPENSPEC`. No other command SHALL start an OpenSpec process.

Refs: ADR-014, REQ-DIST-002, REQ-GOV-015

#### Scenario: SCN-DIST-021-1 Default run starts nothing
- **WHEN** no `[gate] openspec` key exists, `SPECCTX_OPENSPEC` is unset, and a recording `npx` is first on the PATH. Then `init`, `new change`, `context <task>`, `next`, `check --strict`, `gate --strict`, and `archive -y` run
- **THEN** the recording file does not exist and `gate` prints no `upstream` line

#### Scenario: SCN-DIST-021-2 Other commands ignore the variable
- **WHEN** `SPECCTX_OPENSPEC` names a script that writes a marker file, and `init`, `new change`, `context <task>`, `next`, `check --strict`, and `archive -y` run
- **THEN** the marker file does not exist

#### Scenario: SCN-DIST-021-3 One module starts the command
- **WHEN** the test searches `src/` for `fission-ai`, for `SPECCTX_OPENSPEC`, and for a spawn of any command but `git` and `sh`
- **THEN** it finds `SPECCTX_OPENSPEC` only in `src/cli/upstream.ts`, and finds nothing else

### Requirement: REQ-DIST-022 Opt-in upstream validate
When `[gate] openspec` or `SPECCTX_OPENSPEC` holds a command, `gate` SHALL run `<command> validate --all --no-interactive --json` after the native validate, in the root, with `--strict` when `gate --strict` runs. A non-empty variable wins over the key. It SHALL print `upstream: ok` or `upstream: fail`, list each invalid item, and exit 1 on an upstream failure. The log lists the step `upstream` then.

Refs: ADR-014, REQ-DIST-021, REQ-CLI-004

#### Scenario: SCN-DIST-022-1 Upstream passes
- **WHEN** `[gate] openspec` names a shim script that records its arguments, prints a JSON report with valid items, and exits 0, and `gate --strict` runs
- **THEN** the output has `validate: ok (strict)` and then `upstream: ok`, the recorded arguments are `validate --all --no-interactive --json --strict`, and the gate log lists `upstream` after `validate`

#### Scenario: SCN-DIST-022-2 Plain gate passes no strict flag
- **WHEN** the same shim is in the key and `gate` runs without `--strict`
- **THEN** the recorded arguments have no `--strict`

#### Scenario: SCN-DIST-022-3 Upstream fails
- **WHEN** the shim prints a report with one invalid change and its issue, and exits 1
- **THEN** the output has `upstream: fail`, the item `change/<id>`, and the issue message, `gate` exits 1, and the log has `failed_step` equal to `upstream`

#### Scenario: SCN-DIST-022-4 The variable wins
- **WHEN** the key names shim A and `SPECCTX_OPENSPEC` names shim B
- **THEN** only shim B runs. With the variable set and empty, no shim runs

### Requirement: REQ-DIST-023 Upstream and native verdicts differ
When upstream ran, `gate` SHALL compare its verdict with the native verdict for each spec and change. For each item that differs it SHALL print `upstream: differs from native on <type>/<id>`, say that this is a spec-ctx bug, and print the link `https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#report-a-bug`.

Refs: ADR-014, REQ-DIST-022

#### Scenario: SCN-DIST-023-1 Native passes and upstream fails
- **WHEN** the shim reports an invalid item that the native validate accepts
- **THEN** the output has `upstream: differs from native on <type>/<id>`, a line that says this is a spec-ctx bug, and the link to the bug report, and `gate` exits 1

#### Scenario: SCN-DIST-023-2 Native fails first
- **WHEN** a spec has an empty `## Purpose`, the key names a shim, and `gate --strict` runs
- **THEN** the output has `check: fail` and no `upstream` line, the shim does not run, and `gate` exits 1 with `failed_step` equal to `check`

#### Scenario: SCN-DIST-023-3 Both agree
- **WHEN** the native validate and the shim both mark the same item invalid
- **THEN** the output has no `differs` line

#### Scenario: SCN-DIST-023-4 No JSON report
- **WHEN** the shim prints no JSON and exits 0
- **THEN** the output has `upstream: fail` and `no JSON report`, and `gate` exits 1

### Requirement: REQ-DIST-024 Upstream command value and start failure
Any string value of `[gate] openspec` SHALL load, the 0.6.0 default `npx -y @fission-ai/openspec@latest` too. An empty key is off, and so is a set but empty `SPECCTX_OPENSPEC`, whatever the key says. Another type is a config error. When the command exits 127, times out, or gives no JSON report, `gate` SHALL print `upstream: fail`, the first error line, and the key to remove. The key is `[gate] openspec`, or `SPECCTX_OPENSPEC` when the shell sets it.

Refs: ADR-014, REQ-DIST-022

#### Scenario: SCN-DIST-024-1 Command not found
- **WHEN** `[gate] openspec = "/nonexistent/cmd"` and `gate` runs
- **THEN** the output has `upstream: fail`, the shell error line, and a line that names `[gate] openspec`, and `gate` exits 1

#### Scenario: SCN-DIST-024-2 Variable named
- **WHEN** `SPECCTX_OPENSPEC` names a command that exits 3 with no JSON and a message on stderr
- **THEN** the output has `upstream: fail`, that message, and a line that names `SPECCTX_OPENSPEC`

#### Scenario: SCN-DIST-024-3 The 0.6.0 value loads
- **WHEN** `spec-ctx.toml` holds `[gate] openspec = "npx -y @fission-ai/openspec@latest"`
- **THEN** `loadConfig` returns that string, and `init` in an empty project writes no `openspec` key

#### Scenario: SCN-DIST-024-4 Other types
- **WHEN** the key is `5` or `true`
- **THEN** every command exits with the config error `spec-ctx.toml: gate.openspec must be a string.`

#### Scenario: SCN-DIST-024-6 Timeout
- **WHEN** the command runs longer than the limit that the test passes to the runner
- **THEN** the result is a start failure, and `gate` prints `upstream: fail` and `timed out`

#### Scenario: SCN-DIST-024-5 Empty is off
- **WHEN** the key is `""` and the variable has no value, or the key names a shim and `SPECCTX_OPENSPEC` holds an empty string
- **THEN** `gate` starts no process and prints no `upstream` line
