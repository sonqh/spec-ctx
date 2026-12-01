## Why

Change 076 added REQ-CHK-020 and REQ-CHK-021. They match a MODIFIED scenario by its whole `SCN-` ID, and they let a delta omit a retired scenario. Upstream OpenSpec 2.2.0 matches a scenario by its full title. It raises an ERROR for any scenario that a MODIFIED block omits. A delta can pass `specctx check --strict` and fail `openspec validate` and `openspec archive`. This breaks ADR-014 decision 2 and contract C5. ADR-014 order item 2 names this change, and it blocks 0.7.0.

## What Changes

- `scenarioDiff` matches a scenario by its full title, with the upstream rules for repeated names. `archive` follows the same function.
- The retired scenario exemption goes. A missing scenario is an ERROR with the upstream text, in `check` and in `archive`.
- REMOVED: REQ-CHK-020 and REQ-CHK-021. Their IDs and scenario IDs go to `decisions/retired-ids.md`.
- MODIFIED: REQ-GOV-002 takes the `check` rule for a retired scenario ID in an active change. REQ-CHK-016 gets one scenario for the retitle case.
- Two new validate fixtures, one for a retitle and one for a retired omission. The recorder stores the output of upstream 2.2.0.
- The docs say to remove the scenario and add it with a new ID to retitle it.

## Layer and benefit

This is a bug fix that restores ADR-014 contract C5. ADR-007 allows a bug fix. It is not a layer 1 change, so it adds no recall gain. It adds no feature. It keeps the companion promise: no delta passes `check --strict` and fails upstream validate or archive.

Measures:

- C2: the native verdict of `check --strict` equals upstream 2.2.0 on both new fixtures.
- C5: `archive` refuses a retitled or retired-omitted scenario, as upstream does. SCN-CHK-016-6 covers that writer path.

## Out of scope

- New CHK requirement IDs. Branch `feat/0.8-record-model` holds REQ-CHK-022 to REQ-CHK-025.
- The weekly upstream workflow and contract tests (change 082).
- Any engine change outside scenario matching, and any version bump.
- Existing goldens. Only the two new fixtures add recorded files.
