# Design

## Context

- `retireEvidence` in `src/tasks/evidence.ts` renames `<task>.json` to `<task>.reopened-<n>.json` and adds `reason`.
- `carried` in `src/tasks/files.ts` reads the `diff` of the newest reopened copy (REQ-TASK-010).
- `readEvidence` in `src/stats/stats.ts` splits live files from reopened copies and counts `stale` reasons.
- Every other reader asks whether `<task>.json` exists. `listEvidence` skips the copies.
- `.ctx/local/` holds a `.gitignore` with `*` (REQ-JRN-003).

## Decisions

- D1 Reopen. `task reopen` reads the evidence, writes `.ctx/local/reopen/<key>/<task>.json` with `task`, `at`, `reason`, `diff`, and `reopens`, then deletes the evidence file. When a record of the task already exists, the new record merges it. Its `{at, reason}` joins `reopens`, and its `diff` stays when the old evidence has none. Text output is `reopened <task>.`. `--json` keeps its shape, with `evidence` set to null. A task with no evidence file writes a record with no `diff`. Refs: REQ-TASK-005, ADR-004, ADR-012
- D2 Fold. A passing `task done` and a `--manual` close read the record. The new evidence gets `reopens`, the old list plus `{at, reason}`, and the record goes away. With no record, the close reads `reopens` from `git show HEAD:<evidence path>`, one git call. That covers a record lost to `git clean -X` or a second machine. With neither, the evidence has no `reopens` key, so the bytes of new evidence for a task that never reopened stay as they are. Refs: REQ-TASK-005
- D3 Carry. `carried` reads the `diff` of the record first. With no record it reads the newest `reopened-<n>` copy, as before. The filters of REQ-TASK-009 stay. Refs: REQ-TASK-010
- D4 Stats. `stale_catches` counts each entry of `reopens` in live evidence and each `reopened-<n>` copy whose reason contains `stale`. The task list holds one task ID per catch. `--json` stays the same shape. A task whose reopen waits in a local record counts all its reopens at the next close. `stats` reads no file under `.ctx/local/`, because its output goes into `docs/metrics/` and must not depend on one machine. Refs: REQ-STAT-003
- D6 Help. The summary of `task reopen` in `src/cli/help.ts` becomes `Clear the checkbox and keep the reason. Git history keeps the old evidence.` The two help goldens change in that line. The parity repo has no reopen, so the parity goldens stay. Refs: REQ-TASK-005, REQ-CLI-006
- D5 Commit. The task commit of change 070 takes the paths of the evidence. The deleted evidence file comes back in the same path at `task done`, so the commit shows one modified file. `taskCommitPaths` keeps the old copies for older changes. Refs: REQ-TASK-013, ADR-012

## Risks / Trade-offs

- With `[loop] commit = "off"` and no commit between two closes, the bytes of the older evidence are lost. Its time and reason stay in `reopens`. The verify output and the digests do not.
- The record lives on one machine. A reopen on one machine and a `task done` on another give evidence with no new `reopens` entry. The handoff still lists the reason.
