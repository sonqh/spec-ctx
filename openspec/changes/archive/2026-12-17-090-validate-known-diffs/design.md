## Context

The weekly run 49412656644 failed only in `check (2.4.1)`, at `record-validate-goldens.mjs --compare`. The case `change-unknown-key` has `flavour` in `.openspec.yaml`. Upstream 2.4.1 adds `preset` to `KNOWN_METADATA_KEYS` in `dist/core/change-metadata/schema.js`, and the warning prints that list. It also makes `schema` optional when `preset` is set. The replay recorder already skips the cases in its `known-diffs.json`, by change and capability.

## Decisions

- D1 Record a known difference, do not port. REQ-GOV-022 stays as it is, and REQ-GOV-031 adds the validate exception, as replay has its own. `preset` makes upstream accept more. ADR-014 decision 3 ports only a rule that rejects more. Refs: REQ-GOV-022, ADR-014.
- D2 Check the golden verdict first, then the entry. A difference may skip only when its exit and its set of `(type, id, valid)` equal the golden. Only then does an entry match, by case and sha256. A new entry can never hide a changed verdict (C2), and the exit stays out of the entry because the hash holds it. The sha256 covers the UTF-8 of `JSON.stringify` of the result that compare already builds: `exit` in, `openspec`, `root`, and `durationMs` out. A new upstream version with the same output needs no new entry. Refs: REQ-GOV-031.
- D3 Print the sha256 in a well-formed difference line. A human reads it from the weekly log or a local run and writes the entry with a reason. No write mode is added, so the compare mode still writes nothing. Refs: REQ-GOV-031.
- D4 The entry keeps `version` for the reader only. The code does not check it, and a comment in the script says so. `runCase` takes the exit from the process status only. It gives a failure for a signal, no JSON, bad JSON, an `exit` field, or an item without a string `type` and `id` and a boolean `valid`. A failure stays apart from the upstream data. The verdict set keeps JSON types. The loader checks each entry for a case, a sha256 of 64 hex digits, and a reason. A run error gives a line with no sha256, on purpose: no entry can match it. A missing entry file is empty, so task 1.1 runs before the real entry exists. Refs: REQ-GOV-031.
- D5 The test runs in a temp copy. The fixture path of the script is fixed, so task 1.1 copies `scripts/` and `tests/fixtures/validate/` to a temp tree and writes `known-diffs.json` there. The real file never changes in a test, and parallel tests do not race. Refs: REQ-GOV-031.
- D6 Task 1.2 proves both versions. Task 1.3 runs the weekly workflow on the branch and records what ran. The resolver can pick 2.2.0 alone on a cache hit, or a newer latest. The record names the head SHA, the matrix, the run URL, and the result of each version, and marks a skipped version. Refs: REQ-GOV-025.
- D7 The archive and planning recorders get no exception now. They have no difference to record. Refs: ADR-014.

## Risks / Trade-offs

- A repo with a linked `preset`, no `schema`, `skip_specs: true`, and no delta passes upstream 2.4.1 strict. The native validate reports the unknown key and a missing delta, and with a custom schema it also warns on task numbers (`src/validate/change.ts:163,178`). So `check --strict` fails where upstream passes. Adding `preset` to the key list alone would keep the wrong schema and skip rules. `docs/upstream.md` gives the example and says to diagnose with upstream. A port of `preset` is a separate change, after an owner decision under ADR-014.
- An entry goes stale when upstream changes the output again. The compare then fails, which is the point.
