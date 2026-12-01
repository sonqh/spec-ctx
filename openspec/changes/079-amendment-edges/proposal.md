## Why

ADR-011 item 2 of 0.8 asks for `amends` and `supersedes` edges. In the reference project a requirement lives by amendment. Its current text is its latest amendment. An engine that prints the requirement header text prints stale text as current. Change 078 gave a project its own ID kinds. It has no way yet to say that one entry amends or replaces another.

## What Changes

- The scan reads `Amends: <ID>` and `Supersedes: <ID>` lines under an entry, next to `Refs:`. Each target also joins the `refs` of the entry, so `related` follows the edge.
- A new module `src/index/amend.ts` computes the current entry of an ID. The latest amendment is the highest-ordered amender at any depth. A superseded entry points to its successor.
- `context` and `bundle` print the card of an amended entry with the text of its latest amendment and the label `current: <ID>`. The stale text never prints.
- `related` and `bundle` replace a superseded entry or an older amendment with its current ID. `query` keeps them and labels them `current: <ID>`. `bundle --block` prints the current text.
- `check` reports a cycle, an order that the number cannot decide, an entry that is both amended and superseded, and a target of the wrong kind. A target that does not exist is a `dangling-ref`, as for `Refs:`.
- A repository with no edge line gets the same index and the same output as before.

## Layer and benefit

Layer 1 for the retrieval. An agent that asks for a requirement gets its current text with the amendment that holds it. This is the ADR-011 measure of 0 cards with stale text. The check rules are link integrity under ADR-007 item 4.

Measures:
- On `tests/fixtures/families-repo`, extended with an FR amended twice and a superseded FR, `context <id>` prints the latest amendment with its label and never the stale text. A labelled test holds an expected set and one ID that must stay out.
- `check` reports each defect case that the design names.
- This repository keeps `check --strict` at 0 findings, the parity goldens stay as they are, and the full `bun test` passes.
- The index build time of this repository rises by at most 10 percent.
- 0 stale-marker prints across the labelled set of the fixture.

## Out of scope

- Bug and feedback record kinds as files, and `id new` for a declared kind.
- Task citations of kind IDs, the branch ID collision check, the file limit, `split`, the bootstrap skill, pinned invariants, and the query log.
- Edges in this repository. Its change flow keeps MODIFIED deltas for `REQ` and `SCN`.
- A date field or a git or mtime order. The order is the number of the ID.
