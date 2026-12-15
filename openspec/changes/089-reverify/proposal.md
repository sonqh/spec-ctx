## Why

Issue 74 holds a consumer report on 0.7.3. When one task edits a file that earlier done tasks recorded, `next` prints a reopen and done pair for each of those tasks. Each pair runs the full Verify again on the same tree and writes a commit that holds only evidence. One consumer change took 42 such runs, about 70 minutes, and 42 evidence-only commits. A hash change is an observation. A reopen is a workflow decision. The engine turns the first into the second without a decision. The owner approved the design on issue 74 on 2026-12-15.

## What Changes

- `stale-evidence` becomes advisory. A changed file no longer blocks `check --strict` or the gate, so a task can run `gate --strict` in its Verify.
- Two new hard rules guard the record: `evidence-invalid` and `verify-drift`.
- `next` no longer prints a reopen chain after each task. Once no task is open, it returns `repair` with `specctx task reverify <c>`.
- The new command `task reverify <c>` selects the done tasks whose recorded files changed. It runs each distinct Verify command and cwd once. When every group passes and no recorded input changed during the run, it writes the new snapshot into the evidence of each task. It never reopens a task or commits.
- Evidence gains `verified_at` and records a confirmed deletion as `null`.
- A failed batch is one attempt. At the cap, a human decides.
- A gate or an archive approval with a time equal to the newest verification is stale.
- ADR-015 records the decision and a narrow exception to ADR-014.

## Layer and benefit

Layer 2, a fix for a cost defect. The benefit: 13 tasks that share one Verify need 1 run at the end of a change instead of 13, and no evidence-only commit. Layer 1 trust labels keep their meaning and become fresh again after the run.

## Out of scope

- Tasks with `kind: manual`, and the native `archive` command.
- A full rerun of every task at the end of a change. CI `gate --rerun` keeps its git range scope.
- A new action, config field, tracked artifact, or cache.
- Lifecycle grammar for a Verify that later work makes obsolete.
- `gate --json`, folders in `Files:`, the scope of `commit archive`, and rename discovery. These follow in a later change.
- A version bump.
