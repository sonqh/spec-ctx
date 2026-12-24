## Why

GitHub issue #61 reports it. Each module holds its own copy of the pattern of an ID. A change to the ID grammar must edit each copy, and a missed copy fails with no signal.

The issue names four copies. Today 11 files under `src/` hold one. The first count was 10 and missed `src/init/init.ts`.

## What Changes

1. One new module declares the patterns for `REQ`, `SCN`, and `ADR` IDs. The other files build their own forms from it, such as a header or a tag.
2. A new requirement says that no other file under `src/` declares an ID pattern. A test reads the source and names each file that does.
3. No behavior changes. The parity goldens stay the same.

## Job and measure

Context. The links between specs, code, and tests depend on these patterns.

| Measure | Today | Target |
| --- | --- | --- |
| Files under `src/` that declare an ID pattern | 11 | 1 |
| Parity goldens that change | | 0 |

## Choices

The agent makes these. None needs the owner.

- `src/graph/deltas.ts` accepts a looser form than most files. The module keeps it under its own name, because a stricter form changes the output.
- The scripts under `scripts/` keep their copies. They do not import from the engine.

## Out of scope

- New ID kinds, or a change of the grammar.
- The kinds that a project declares in `[[ids.kind]]`.
