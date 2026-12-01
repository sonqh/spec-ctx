## REMOVED Requirements

### Requirement: REQ-DIST-020 No OpenSpec process
**Reason**: ADR-014 decision 2. `[gate] openspec` and `SPECCTX_OPENSPEC` have an effect again, as an opt in. The three scenarios say that they have none.
**Migration**: REQ-DIST-021 holds the default path. REQ-DIST-022, REQ-DIST-023, and REQ-DIST-024 hold the opt in. The old IDs go to `decisions/retired-ids.md`.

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

#### Scenario: SCN-DIST-002-11 Loop keys
- **WHEN** `spec-ctx.toml` has no `[loop]` section, or `init` writes the file
- **THEN** `loadConfig` gives `max_attempts: 3` and `archive: "ask"`. The written file has both keys under `[loop]` with a comment above each, and 15 keys in all

#### Scenario: SCN-DIST-002-12 No OpenSpec command
- **WHEN** `init` writes `spec-ctx.toml` in an empty project, `SPECCTX_OPENSPEC` is unset, and `gate` runs
- **THEN** the file has no `openspec` key and `gate` starts no process for OpenSpec

#### Scenario: SCN-DIST-002-13 Init starts no process
- **WHEN** `init` runs in an empty folder with a recording `npx` first on the PATH
- **THEN** the recording file does not exist, `spec-ctx.toml` has no `openspec` key, the output has no line about the OpenSpec version, and `openspec/specs/`, `openspec/changes/archive/`, and `openspec/config.yaml` exist

## ADDED Requirements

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
