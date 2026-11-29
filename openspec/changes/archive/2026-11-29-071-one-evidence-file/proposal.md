## Why

`git ls-files .ctx/evidence` lists 517 files. 181 of them are `*.reopened-<n>.json` copies. `task reopen` moves the old evidence to a new copy each time, and the copy stays in git for good. Change 069 left 16 tracked evidence files for 8 tasks. Fail files were never the cause, because `.ctx/evidence/.gitignore` already keeps them out.

Since change 070, each task closes with its own commit when `[loop] commit` is `"task"`. Git history then holds every old evidence file. A copy in the tree holds the same bytes a second time.

## What Changes

- `task reopen` deletes the evidence file and writes no `reopened-<n>` copy. It keeps the reason, the time, the old `diff`, and the old `reopens` list in `.ctx/local/reopen/<change>/<task>.json`, which git never sees (REQ-TASK-005).
- The next passing `task done` writes `reopens` into the new evidence, the old list plus one `{at, reason}`, and removes the local record (REQ-TASK-005).
- The repair carry reads the `diff` of the local record first, then the newest `reopened-<n>` copy of an older change (REQ-TASK-010).
- `stats` counts the stale catches from `reopens` and from the old copies (REQ-STAT-003).
- Old `reopened-<n>` files stay as they are.

## Layer and benefit

Layer 2, the loop, and the checks that keep the links true. An owner request of 2026-11-29, after change 070. One task keeps one evidence file in the tree. A change with 8 tasks adds 8 evidence files, not 16. The rule "an evidence file exists, so the task has evidence" does not change, so no reader of evidence changes.

## Planned measure

Count the tracked evidence files that each change of 069 and 070 would add under the new rule, against the count today. Count the evidence files that change 071 adds. Show that `stats` gives the same `stale_catches` for 069 before and after. Give one real figure: the files of a task commit after a reopen and a close in this change. The record goes in `docs/verification/071.md`.

## Out of scope

- A move or a merge of the 181 old copies. They belong to archived changes, and ADR-010 keeps archived evidence as it is.
- A change to fail files.
- One evidence file per change.
