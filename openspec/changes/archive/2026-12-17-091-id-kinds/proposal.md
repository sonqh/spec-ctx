## Why

ADR-011 sets version 0.8, and ADR-014 keeps one of its items: ID kinds, change 078. The scanner knows REQ, SCN, and ADR only. A project with FR, bug, or feedback IDs gets nothing from `query`, `related`, `bundle`, or `context`.

Change 078 lives, archived, on branch `feat/0.8-record-model` on 2026-11-30, before ADR-014. It never reached `main`. ADR-014 lets it land after the contract test and with a guard that refuses a declared heading site under `openspec/specs/`.

## What Changes

- `spec-ctx.toml` gets `[[ids.kind]]` tables, as 078 built them: a name, a pattern, and a site.
- The scan indexes each declared kind. `Refs:` lines link to and from it, and the retrieval commands resolve it.
- `duplicate-id` covers every declared kind and names the first site. A new rule `duplicate-task-id` reports a task number that a tasks file defines twice. An advisory line `kind-without-entry` shows a declared kind that finds nothing.
- The guard. A declared kind never defines an ID under `openspec/`. The config refuses a `files` glob that starts with `openspec/`, and the scan skips that folder for declared kinds. OpenSpec owns the grammar there (ADR-014 C5, C6).
- With no kind declared, the index and retrieval behave as today. `duplicate-task-id` still applies.
- Fixes for gaps in the 078 code. A kind edit or a moved symlink target makes the index stale. The scan tests a pattern alone. Built-in ID shapes stay built in. `## REMOVED` applies to declared entries.

## Layer and benefit

Layer 1. Retrieval works on a project with its own ID grammar. The guard keeps C5 and C6 true.

Measures, the done criteria of 0.8 that the owner approved on 2026-12-16:
- On the fixture repo of 078, `context` reaches recall 1.0 on its three labelled inputs.
- This repository keeps 0 findings, and the parity goldens stay as they are.
- The index build time of this repository rises by 10 percent at most.
- The upstream compare scripts pass for OpenSpec 2.2.0 and the npm latest version.

## Out of scope

- Change 079, `amends` and `supersedes`. It stays parked on its branch.
- `id new` for a declared kind, record files for bugs and feedback, `split`, and the file limit.
- `Covers:` lines and code tags stay REQ only. Gate gets no ID collision check across branches.
- The release of 0.8.0. The owner asks for it after the archive.
