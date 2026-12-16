## Context

The weekly run 49412656644 failed only in `check (2.4.1)`, at `record-validate-goldens.mjs --compare`. The case `change-unknown-key` has `flavour` in `.openspec.yaml`. Upstream 2.4.1 adds `preset` to `KNOWN_METADATA_KEYS` in `dist/core/change-metadata/schema.js`, and the warning prints that list. It also makes `schema` optional when `preset` is set. The replay recorder already skips the cases in its `known-diffs.json`, by change and capability.

## Decisions

- D1 Record a known difference, do not port. `preset` makes upstream accept more. ADR-014 decision 3 ports only a rule that rejects more. Refs: REQ-GOV-022, ADR-014.
- D2 Match by case, exit, and sha256 of the output. A case name alone would hide any later change in the same case. Compare gains the sha256 of the UTF-8 of `JSON.stringify` of the result, the same string it compares now: `exit` in, `openspec`, `root`, and `durationMs` out. The exit match keeps a known difference from hiding a verdict change (C2). A new upstream version with the same output needs no new entry. Refs: REQ-GOV-022.
- D3 Print the sha256 in the difference line. A human reads it from the weekly log or a local run and writes the entry with a reason. No write mode is added, so the compare mode still writes nothing. Refs: REQ-GOV-022.
- D4 The entry keeps `version` for the reader only. The code does not check it, and a comment in the script says so. A run error gives a line with no sha256, on purpose: no entry can match it. Refs: REQ-GOV-022.
- D5 The test runs in a temp copy. The fixture path of the script is fixed, so task 1.1 copies `scripts/` and `tests/fixtures/validate/` to a temp tree and writes `known-diffs.json` there. The real file never changes in a test, and parallel tests do not race. Refs: REQ-GOV-022.

## Risks / Trade-offs

- A repo that uses `preset` with OpenSpec 2.4.1 gets a native validate warning from spec-ctx, and `check --strict` fails. Upstream accepts it. With `preset`, no `schema`, and `skip_specs`, the native validate ignores `skip_specs` and runs the spec-driven task checks (`src/validate/change.ts:170,178`), so it can give errors that upstream does not. `docs/upstream.md` says so. A port waits for an owner decision under ADR-014.
- An entry goes stale when upstream changes the output again. The compare then fails, which is the point.
