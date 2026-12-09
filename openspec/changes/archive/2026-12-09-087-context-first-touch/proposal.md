## Why

A stranger types a question into `context` and gets `no such file`. They have no pointer to `query`. ADR-014 item 6 asks for one.

An adopted repo has IDs in its main specs, but its archived deltas have none. `context <archived task>` prints no requirement. The 085 baseline shows requirement recall 0.00 on 706 labels in 3 external repos. The note on such a task says "the blocks come from its change". That is false for these deltas.

`query` keeps an entry only when every term matches. One missing term drops an entry that holds all the others. Equal scores give an order that says little. This is issue #60.

## What Changes

- `context` with free text exits 2 and prints the exact `query` command on stderr.
- A task that cites no requirement gets the main requirements of its change deltas. A header with no ID resolves by its capability and its folded title. The reason is `delta of <key>`.
- `query` ranks with BM25. The weights 3, 2, and 1 stay as boosts. It falls back to OR when AND finds nothing, and says so on stderr. `--exact` keeps the old rule.
- `scripts/recall.mjs` reports recall without the delta entries, and the p95 time of `query`.
- `docs/verification/087.md` holds the before and after numbers. It also corrects the 086 record: ADR-014 item 6 comes before the query log of item 7.

## Layer and benefit

Layer 1, retrieval (ADR-007). The change makes `context` and `query` answer more for the first touch of a stranger.

Benefit, measured with `scripts/recall.sh` and `scripts/recall-external.sh`:

- Requirement recall on the 3 external repos rises from 0.00. The labels use the same header rule, so the record reports the share that comes from the delta fallback apart from the rest.
- `body_recall` on this repo stays at or above its baseline. The target is 0.8 (ADR-010).
- The p95 time of `query` stays under 200 ms (ADR-007 item 6).

## Out of scope

- Stale evidence from a shared file such as a lockfile (issues #55 and #64 part b).
- The ID regex module, change 078 (#61).
- The query log of ADR-014 item 7, the next change.
- Any LLM call, embedding, server, or new runtime dependency.
- `related` for ID-less deltas, and `context` for a change input with ID-less deltas.
- An edit to the archived 086 files.
