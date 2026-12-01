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

Layer 2, the gate. It adds no feature. It restores the compatibility promise of ADR-014: no delta passes `check --strict` and fails upstream validate. The measure is C2, the `check --strict` verdict equals upstream on `tests/fixtures/validate`, for the two new fixtures as well.

## Out of scope

- New CHK requirement IDs. Branch `feat/0.8-record-model` holds REQ-CHK-022 to REQ-CHK-025.
- The weekly upstream workflow and contract tests (change 082).
- Any engine change outside scenario matching, and any version bump.
- Existing goldens. Only the two new fixtures add recorded files.
