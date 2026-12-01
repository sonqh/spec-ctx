## Context

Change 076 removed the OpenSpec process from `gate`. `[gate] openspec` loads with any value and `gate` prints a note. `SPECCTX_OPENSPEC` has no effect. In 0.6.0 the key was a command, default `npx -y @fission-ai/openspec@latest`, and `gate` ran `<cmd> validate --all --strict --no-interactive`. `init` of 0.6.0 wrote the key, so many adopter repos still hold it.

Upstream 2.2.0 has `validate --all --json`. The report is `{ items: [{ id, type, valid, issues: [{ level, path, message }] }], summary, version }`. In v2.2.0 an item has the type `change` or `spec` only. A `config` item came after that tag, so the code accepts and ignores any other type. The native validator returns the same item shape from `validateRepo` in `src/validate/run.ts`.

Facts that bound the work:

- `scripts/no-openspec.sh` and REQ-GOV-015 stay true for the default path. A test of the opt in uses a shim script under a temp dir, never a real OpenSpec CLI and never the network.
- 39 test files set `SPECCTX_OPENSPEC` to `true` or a stub. Once the variable has an effect, a test that runs `gate` under it gets an `upstream` line. Task 1.1 removes those lines first, while the variable is still inert.
- `tests/gov/no-openspec-wire.test.ts` flags a line that runs `openspec <verb>` or `npx` with `openspec`. The new tests call a shim named `shim.sh`.
- ADR-014 "What stops" lists new gate features. The owner approved this one on 2026-12-01. Task 3.1 adds a dated line to ADR-014. The default behavior does not change.

## Decisions

- D1 One new module, `src/cli/upstream.ts`, resolves the command, runs it, reads the report, and compares verdicts. `gate.ts` calls it. The module is the only file of `src/` that names `SPECCTX_OPENSPEC`. It spawns `sh -c`, as 0.6.0 did, with `childEnv()` (REQ-DIST-016), a large `maxBuffer`, and a timeout of 300 seconds. A timeout (`status === null`) is a start failure that says `timed out`. The reader parses JSON from the first `{` of stdout, so a banner line from `npx` does not hide the report. This follows ADR-014 decision 2.
- D2 The step `upstream` runs after `validate` and before `spec-length`. It joins the log `steps` only when it runs, so the six steps of SCN-CLI-004-7 stay as they are. This follows ADR-014 decision 3.
- D3 The command line is `<cmd> validate --all --no-interactive --json`, plus `--strict` only when `gate --strict` runs. This is the rule of 0.6.0. The native validate has the same split, so the two verdicts compare. The `--json` flag gives items, so differences get names.
- D4 A report that is not JSON, or has no `items`, falls back to the exit code. Exit 0 prints `upstream: ok` and compares nothing. A failed exit with no report is a start failure. Exit 127 is the same. The message holds the first error line and names `[gate] openspec`, or `SPECCTX_OPENSPEC` when the shell sets it. This covers an offline `npx`.
- D5 The comparison uses the raw native verdict of `validateRepo(root, strict)`, not the baseline. Upstream knows no baseline, so a baselined fault counts as invalid on both sides. An item of another type than `change` or `spec` takes part in the exit code and not in the comparison. An item that only one side lists counts as a difference.
- D6 Upstream runs only when every native step before it passed. A failed `check` or `validate` stops the gate as before, and upstream does not run. The gate fails when either side fails. This follows ADR-014 decision 3.
- D7 Upstream is the authority on the grammar, but `check` has rules of its own. A native fault that upstream accepts is a native finding, so the gate stops on it.
- D8 A value of the 0.6.0 default, or any string, loads and opts in. 0.6.0 repos regain 0.6.0 behavior and add the difference report. The docs advise a pin such as `@fission-ai/openspec@2.2.0`. An empty string is off. A set but empty variable is off too, whatever the key says, so a shell can turn a repo key off. A non-string key is a config error with the 0.6.0 wording. `init` writes no key and no comment line for it. This follows ADR-014 decision 4 (opt in) and contract C7.
- D9 REMOVED REQ-DIST-020, because its three scenarios say that the key has no effect and a MODIFIED block may not drop or retitle them. REQ-DIST-021 to REQ-DIST-024 replace it. SCN-CLI-004-6 and SCN-DIST-002-12 keep their ID and title and get new WHEN and THEN lines, because REQ-CLI-004 and REQ-DIST-002 carry 13 other scenarios. REQ-GOV-015 gets a new Refs line. The lead adds `id retire REQ-DIST-020` after the archive. This follows 081/D4.
- D10 Part B edits the files named in tasks 3.1 and 3.2. Dated records, ADRs, archived changes, and spec text that states a CI condition stay. A new test, `tests/gov/companion-wording.test.ts`, holds the forbidden phrases. This follows ADR-014 decision 5.
- D11 The help text of `gate` gains one sentence about the key. The help golden changes through `SPECCTX_HELP_RECORD=1`. `docs/verification/082.md` carries the note.
- D12 This change creates no ADR. Task 3.1 adds one dated line to ADR-014 under `What stops` and shifts its order numbers by one, because the upstream contract change becomes 083.

## Risks / Trade-offs

- A repo with the 0.6.0 key now hits the network on each `gate` again. The default install of 0.7.0 shows no change. The CHANGELOG says how to stop it.
- `--json` of an old OpenSpec release may differ. D4 falls back to the exit code.
- A baselined repo that opts in fails at `upstream`, because upstream sees the faults that the baseline hides. This is the purpose of the opt in, and the docs say so.
- SCN-CLI-004-6 and SCN-DIST-002-12 change their content under a stable ID. A strict retirement needs a REMOVED block of REQ-CLI-004 and REQ-DIST-002. That costs 20 scenarios and 40 test tags. The lead decides.
- The title of REQ-DIST-021 and the title of REQ-GOV-015 still say "no OpenSpec". They state default and CI conditions. They are not user-facing text.
- A native fault that upstream accepts never shows as a difference, because the gate stops on it first. The weekly contract test of change 083 covers that direction.
