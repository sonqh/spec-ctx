## Context

The weekly run 49412656644 failed only in `check (2.4.1)`, at `record-validate-goldens.mjs --compare`. The case `change-unknown-key` has `flavour` in `.openspec.yaml`. Upstream 2.4.1 adds `preset` to `KNOWN_METADATA_KEYS` in `dist/core/change-metadata/schema.js`, and the warning prints that list. It also makes `schema` optional when `preset` is set. The replay recorder already skips the cases in its `known-diffs.json`, by change and capability.

## Decisions

- D1 Record a known difference, do not port. `preset` makes upstream accept more. ADR-014 decision 3 ports only a rule that rejects more. Refs: REQ-GOV-022, ADR-014.
- D2 Match by sha256 of the output. A case name alone would hide any later change in the same case. The sha256 of the output that compare already builds ties the entry to one result. A new upstream version with the same output needs no new entry. Refs: REQ-GOV-022.
- D3 Print the sha256 in the difference line. A human reads it from the weekly log or a local run and writes the entry with a reason. No write mode is added, so the compare mode still writes nothing. Refs: REQ-GOV-022.
- D4 The entry keeps `version` for the reader only. The code matches on case and sha256. Refs: REQ-GOV-022.

## Risks / Trade-offs

- A repo that uses `preset` with OpenSpec 2.4.1 gets a native validate warning from spec-ctx, and `check --strict` fails. Upstream accepts it. `docs/upstream.md` says so. A port waits for an owner decision under ADR-014.
- An entry goes stale when upstream changes the output again. The compare then fails, which is the point.
