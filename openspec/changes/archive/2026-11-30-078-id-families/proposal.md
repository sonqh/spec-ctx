## Why

ADR-011 sets version 0.8, the record model. A project with its own ID grammar gets no retrieval today. The scanner knows REQ, SCN, and ADR only. The reference project has FR, amendment, bug, and feedback IDs. `query`, `related`, `bundle`, and `context` cannot see them.

One ID also can have two definition sites. The engine then picks one and labels the other as stale. `check` reports some of these cases and misses others.

## What Changes

- `spec-ctx.toml` gets `[[ids.kind]]` tables. Each declares a name, a pattern, and a definition site: a header of a level, or the title of a file.
- The scan reads each declared kind into index entries. `Refs:` lines link to them and from them. `query`, `related`, `bundle`, and `context` resolve them with no code of their own.
- `duplicate-id` covers every declared kind and prints the first site.
- A new rule, `duplicate-task-id`, reports a task number that a tasks file defines twice. `task start <change>/<n>`, `context`, and the evidence file keyed by `<change>/<n>` are ambiguous then. It is a baseline debt kind.
- With no kind declared, every command behaves as today.

## Layer and benefit

Layer 1 for the kinds. Retrieval works on a project with its own ID grammar. The measure is a fixture repo shaped like the reference project. `query` and `context` return its FR, amendment, bug, and feedback entries.

The definition site rule is link integrity under ADR-007 item 4. It keeps the answers of layer 1 true.

Measures:
- The fixture repo gets correct `query` and `context` results for its own IDs. A labelled task on it has an expected ID set, and `context` reaches recall 1.0.
- `check` reports a second site in each case that the design names.
- This repository keeps 0 findings and the parity goldens stay as they are.
- The index build time on this repository rises by at most 10 percent.
- 078 needs 0 hand `git add`.

## Out of scope

- `id new` for a declared kind. Allocation moves to the 0.8 record change.
- `amends` and `supersedes` edges.
- Bug and feedback record kinds as files.
- The branch ID collision check of `gate`.
- The file limit, `split`, the bootstrap skill, pinned invariants, and the query log.
- Code tags and `Covers:` tags for a declared kind. They stay REQ only.
- The `unknown id` error for an input shaped like a declared kind that no entry holds.
