## Context

Issue #61. Each module holds its own copy of the pattern of an ID. A search finds 11 files under `src/`. The proposal counts 10. The eleventh is `src/init/init.ts`, which holds a loose form for the templates.

## Decisions

- D1 The new file `src/ids/grammar.ts` holds the patterns as source strings. Each caller builds its own `RegExp` with its own anchors, groups, and flags. No shared `RegExp` object has the `g` flag, so no `lastIndex` passes between callers. It follows ADR-002.
- D2 The module imports nothing, so a command that loads it loads no other code. This keeps the module list of ADR-001 and REQ-CLI-003 small.
- D3 The two loose forms keep their own names. `src/graph/deltas.ts` takes any capability code. `src/init/init.ts` takes any token after the kind. A stricter form changes the output. It follows ADR-014.
- D4 The test looks for the shape of a pattern, not for the text of today. A shape is a kind prefix before a class, a group, or a digit escape. It is also a choice of two kinds, or a capability class. It follows ADR-002.
- D5 Decision IDs, task IDs, and declared kinds stay where they are. The proposal names only three kinds. It follows ADR-002.

## Lanes

- What must finish first: group 1, the module and its callers.
- Which groups are independent: none.
- Who owns a shared file: group 2 owns the changelog and the record.
- Is one group enough: group 1 is one task, because the test passes only when each caller uses the module. Group 2 holds the changelog and the full CI run.

## Risks / Trade-offs

- A test on text cannot find each possible pattern. A pattern that hides its kind prefix passes. A string split in two, such as `"ADR-" + "\\d{3}"`, also passes. Review covers these cases.
- A source string needs double escapes. The parity goldens and a comparison of each old and new `RegExp` source cover this.
