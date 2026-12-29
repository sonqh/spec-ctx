# `adopt` on the three pinned repositories

ADR-016 has this condition for 1.0: "`adopt` adds no new finding on the three pinned repositories." On 2026-12-29 the condition holds. No code changed for it.

## Setup

- spec-ctx at commit `e1d27a76`, Node v22.24.0, linux x64.
- The repositories and pins come from `bench/recall/external-*.json`. Each one is a local clone at its pin. The run pushed nothing.
- The upstream check is `@fission-ai/openspec@2.2.0` with `validate --all --strict`.

## Result

| Measure | interlock | spek | FylloCode |
| --- | --- | --- | --- |
| Headers that got an ID | 3,975 | 1,790 | 1,850 |
| Spec files changed | 104 | 56 | 70 |
| Hard findings of `check` before | 3,975 | 1,790 | 1,850 |
| Hard findings of `check` after | 0 | 0 | 0 |
| Upstream issues before and after | 359, 359 | 164, 164 | 65, 65 |
| Second `adopt` | nothing to adopt | nothing to adopt | nothing to adopt |

- Each hard finding before `adopt` is a `missing-id`.
- The upstream issues are the same ones, not only the same number. The compare ignores the new IDs.
- Without the new IDs, each changed spec file has its old bytes.
- The result was the same in three setups: no config, `init` first, and the `[scan]` table of the benchmark. That run used the build of `d663cf14`, one merge earlier.

## What `check --strict` shows

`check --strict` cannot judge the tests of a requirement that has no ID. After `adopt` it can, so each `missing-id` line becomes one `uncovered` or `scenario-untested` line.

| Rule | interlock | spek | FylloCode |
| --- | --- | --- | --- |
| `missing-id` before | 3,975 | 1,790 | 1,850 |
| `uncovered` after | 893 | 401 | 425 |
| `scenario-untested` after | 3,082 | 1,389 | 1,425 |
| `invalid-spec` before and after | 353 | 158 | 65 |

This is old debt with a name. The condition reads `check`, because `adopt` itself compares `check` before and after the write. The documented next step is `baseline write`. After it, `check --strict` shows 0 findings and `gate --strict` exits 0 on all three.

## Deltas of active changes

None of the three pins has an active change, so the table covers main specs only. A second run moved archived changes back to active. It took the newest ones with only MODIFIED blocks, at most five for each repository.

| Measure | interlock | spek | FylloCode |
| --- | --- | --- | --- |
| Changes made active | 1 | 5 | 5 |
| Requirements in their deltas | 1 | 9 | 5 |
| Unmatched delta headers | 0 | 0 | 0 |
| New findings of `check` | 0 | 0 | 0 |

This run has no other kind of block. The tests of `adopt` cover ADDED and RENAMED blocks. No test covers a REMOVED block. One delta written by hand for spek removed one requirement. `adopt` gave it the ID of the main header, and `check` had no hard finding.

## Run it again

Run this in a clone at the pin:

```bash
specctx check --json > before.json
specctx adopt
specctx check --json > after.json
specctx adopt                  # prints: nothing to adopt
specctx baseline write
specctx gate --strict
```
