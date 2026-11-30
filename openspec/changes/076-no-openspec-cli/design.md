## Context

ADR-011 item 1 and the delivery list of 0.7 end here. After 073, 074, and 075 these places still start or name OpenSpec. `src/init/init.ts` runs `npx ... --version`. `src/config.ts` holds `DEFAULT_OPENSPEC` and the `[gate] openspec` key. `src/cli/commands.ts` reads `SPECCTX_OPENSPEC`. `src/cli/gate.ts` carries the unused `GateOpts.openspec`. `src/loop/openspec.ts` has no importer. `src/cli/root.ts` stops a root with no `openspec/`. Four scripts under `tests/paths/` and `tests/schema/`, `tests/adopt/write.test.ts`, and the docs call the CLI. The native validator rejects a MODIFIED block that renames a scenario, so two stale titles cannot change.

## Decisions

- D1 Delete `src/loop/openspec.ts`, `DEFAULT_OPENSPEC`, `detectOpenspec`, `OPENSPEC_NOTE`, and `GateOpts.openspec`. `init` starts no process. This follows ADR-011 item 1 and creates no ADR.
- D2 `[gate] openspec` loads with any value. It has no effect. A config with the key still works. `gate` prints one note on stderr, so stdout and `--json` keep their goldens. `SPECCTX_OPENSPEC` has no effect and prints no note, because a shell may set it for years. The README says so. We rejected a check finding, since an old key would then fail `check --strict` on every existing repo. ADR-011 item 1.
- D3 A root is a project when `spec-ctx.toml` or `openspec/` exists. The OpenSpec layout stays, as the owner decided in ADR-011 Delivery. `init` creates `openspec/specs/`, `openspec/changes/archive/`, and `openspec/config.yaml` with `schema: spec-driven` when missing. It reuses the scaffold of `newChange`. The message names `specctx init`.
- D4 `new change` outside a project exits 2 and names `specctx init`. OpenSpec 2.2.0 made an implicit root. Native code does not, because `findRoot` falls back to the current directory. A typo in a path would then create `openspec/` there. An explicit `init` is one more command and no wrong folder. ADR-011 item 1.
- D5 The validator matches a scenario by its ID when both titles start with the same `SCN-` ID. A title with no ID matches by full title. `scenarioDiff` serves `check` and `archive`, so both follow it. The 2.2.0 goldens hold no ID title, so they stay equal. This creates no ADR. It extends ADR-011 item 2, which keeps the grammar.
- D6 The four path scripts, `validate.sh`, and `roundtrip.sh` use `specctx init`, `new change`, `check --strict`, and `archive`. The 2.2.0 recordings stay as recordings under `tests/fixtures/`, and no test runs `npx openspec`. `tests/fixtures/openspec-stub.sh` goes away. ADR-011 measure 0.7.
- D7 `tests/gov/no-openspec.sh` puts a shim dir first on PATH. The shim holds `npx` and `openspec`. Each writes a marker and exits 127. The script runs `bun run test` and `tests/parity/run.sh`, then asserts that no marker exists. `ci-local.sh` and `ci.yml` run it. ADR-011 measure 0.7.
- D8 `CLAUDE.md`, the skill, and the guidance change to native commands. The owner authorized the `CLAUDE.md` edit in ADR-011 Delivery. A skill edit needs the refresh command of the skill rules. The archive guidance keeps its order and drops the CLI line.

## Risks / Trade-offs

- A user who relied on `SPECCTX_OPENSPEC` for a fork sees no effect. Changes 073 to 075 removed every call that it could redirect.
- D5 weakens the scenario-loss rule for a retitle. A replaced ID with new meaning passes. The review of the MODIFIED block still reads it.
- `init` writes more files in a bare repo. The layout is what `new change` already scaffolded, so nothing new appears.
- Many test files set `SPECCTX_OPENSPEC`. Task 2.2 runs the full `bun test` to catch each one.
