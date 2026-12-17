## Why

Issue #73. The weekly upstream check fails on OpenSpec 2.4.1, the npm latest version. One validate case differs: `change-unknown-key`. OpenSpec 2.4.1 adds the `.openspec.yaml` key `preset`, so its warning lists one more known key. The verdict of the case is the same. The floor 2.2.0 passes all five scripts.

ADR-014 decision 3 sets the response. spec-ctx claims parity with the pinned 2.2.0. A new upstream rule that rejects more gets a port. Other upstream changes wait. The key `preset` accepts more, so it waits. The weekly run must still pass, or it hides the next real drift. Change 091 also needs a green contract run for its task 4.1.

## What Changes

- The validate recorder reads `tests/fixtures/validate/known-diffs.json`, as the replay recorder reads its own. An entry names a case, the sha256 of the output, the upstream version for the reader, and a reason.
- A case gives no line only when its exit and verdicts equal the golden, and an entry has the sha256 of its output. Any other change in that case still fails.
- A well-formed difference line prints the sha256 of the output, so a human can record it.
- One entry for `change-unknown-key` on 2.4.1.
- `docs/upstream.md` names the difference and a linked `preset` case where the native validate fails and upstream passes.

## Layer and benefit

Neither layer directly. It keeps the links true, as ADR-007 allows. The weekly contract check goes green on 2.2.0 and 2.4.1, so the next real drift shows. It unblocks change 091.

Measures:
- The five compare scripts pass for 2.2.0 and 2.4.1.
- A changed output in a known case still fails, in a test.
- The weekly workflow passes on this branch, and the merge closes issue #73.

## Out of scope

- A port of `preset` into the native validate, `new change`, or `scripts/upstream-keys.json`. It waits under ADR-014 decision 3.
- Known differences for the archive and planning recorders. They pass on 2.4.1.
- A version range in an entry. The sha256 already ties an entry to one output.
