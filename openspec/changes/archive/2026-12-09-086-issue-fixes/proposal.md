## Why

Users of 0.7.0 filed issues that cost a manual step or hide a cause. The weekly upstream check also failed on a false difference. The fixes are small and ship as 0.7.1.

- #59: the check failed for 2.2.0 and 2.3.0 on `archive/bad-dest-exists`. Upstream prints `✖` or `×` as the error mark, by terminal. The golden holds `×`.
- #64: a failed task commit names the first stderr line of the hook. The cause sits in the last lines.
- #54: the repair that `next` prints runs no `task start`, so `task done` has no diff base and drops the edits of the repair.
- #63: `docs/reference.md` names two `init` flags that `init` rejects.
- #56: `lint ste` with no file and empty stdin reports a pass.
- #57: `commit plan` leaves out other changed paths and says nothing.
- #62: the README shows only `npx -y`, about 0.4 to 0.9 seconds a call.

## What Changes

- The archive recorder maps `✖` to `×` (REQ-GOV-028).
- A failed commit prints the last lines of the git output (REQ-TASK-018).
- `task reopen` writes a diff base into the local reopen record. `task done` uses it when no `task start` ran (REQ-TASK-019, REQ-TASK-010).
- The reference names only flags that `init` accepts (REQ-GOV-029).
- The linters exit 2 on empty stdin with no file (REQ-LINT-004).
- `commit plan` prints `left out: <path>` lines. The commit module lists both sides of a move (REQ-LOOP-020).
- The README names a local install for agents.
- The CHANGELOG gets the entry under `## Unreleased`. No version bump.

## Order

ADR-014 lists the query log as the next item. This batch goes first at the request of the owner on 2026-12-09, and because #59 must close within 7 days. The query log and later items take the next free change numbers.

## Layer and benefit

Layer 2 bug fixes and docs, in scope under ADR-007. #62 serves layer 1: a `context` call drops from about 0.5 seconds to about 0.05 seconds with a local install. #59 closes an `upstream-drift` issue within the 7 days of ADR-014.

## Out of scope

- #64 part b and #55, stale evidence from a shared file. They need a decision of the owner.
- #60 and #61. They go to 0.8 with items 6 and 8 of ADR-014.
- #52. It is research.
- The `version` field of `package.json`.
