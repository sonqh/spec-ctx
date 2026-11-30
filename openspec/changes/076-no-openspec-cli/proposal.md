## Why

ADR-011 makes spec-ctx own the life cycle of a spec. Changes 073, 074, and 075 replaced the validate, archive, and planning calls. Four traces of the OpenSpec CLI remain. The `init` version probe runs `npx`. The `[gate] openspec` key and `SPECCTX_OPENSPEC` still exist. The root check tells a new user to run `npx ... openspec init`. The README, `CLAUDE.md`, the skill, and four CI scripts still call the CLI. A user on an offline machine cannot finish `init` without a delay and a note.

## What Changes

- `init` runs no probe, writes no `openspec` key, and creates the missing `openspec/` layout.
- `[gate] openspec` loads, has no effect, and `gate` prints one note. `SPECCTX_OPENSPEC` has no effect.
- A root is a project when it holds `spec-ctx.toml` or `openspec/`. The message names `specctx init`. `new change` creates no implicit root.
- A MODIFIED block may retitle a scenario that keeps its whole ID, and may omit a retired one. This clears SCN-DIST-016-3 and SCN-CLI-004-6. SCN-DIST-002-9 and SCN-DIST-002-10 change meaning, so they retire.
- The path tests, the schema tests, and the adopt test use native commands. The existing `ci:local` steps run behind an `npx` and `openspec` shim, and no marker may exist after them.
- The README, `CLAUDE.md`, `docs/`, the `specctx-run` skill, the archive guidance, `.claude/agents/engineer.md`, and the package description drop the OpenSpec CLI.

## Layer and benefit

Neither layer. This is ADR-007 item 4 support and ADR-011 item 0.7 item 4. The skill and doc text is layer 2. The measure is ADR-011 0.7: the parity goldens and `bun run ci:local` pass with no OpenSpec CLI, and the shim sees 0 calls. A stranger on a repo with no OpenSpec runs `specctx init` and `context` with no network.

## Out of scope

- The 0.8 work: ID families, amendments, record kinds, file limits, `split`, the bootstrap skill, pinned invariants.
- The per-task commit bug.
- The migration behavior of `adopt` beyond a removed CLI call.
- Files under `docs/verification/` that name the old CLI.
