# ADR-015 Evidence is a record, reverify runs once at the end

Status: accepted. Date: 2026-12-15. The owner accepted it on 2026-12-15 after four review rounds on issue 74. It supersedes the stale clause of ADR-004 and makes a narrow exception to ADR-014.

## Context

ADR-004 says that `check --strict` reports evidence whose file digests no longer match the tree. Since change 066, evidence records the named files, the Verify files, and the diff of a task. A file that many tasks share, such as a Verify script, then makes every earlier task stale after one edit. `next` prints one reopen and done pair for each of those tasks. Each pair runs the same Verify on the same tree and writes a commit with evidence only.

A consumer report on 0.7.3 counted 42 such runs in one change, about 70 minutes, and 42 evidence-only commits. A Verify that runs `gate --strict` also failed inside its own task, because the edits of the running task made earlier evidence stale.

A digest change proves that a file changed. It does not prove a regression. A reopen is a workflow decision. The engine made the decision from the observation alone.

## Decision

1. Evidence records what passed. `at` stays the completion time and `diff` stays what the task changed. `files` and `verify` hold the newest passing run, and `verified_at` holds its time.
2. `stale-evidence` is advisory. Its name stays, so baselines and consumer scripts keep working.
3. Two hard rules guard the record. `evidence-invalid` catches evidence that does not prove a pass. `verify-drift` catches a Verify command or cwd that changed since the pass. A drift goes to a human, because a new Verify may be weaker than the one it replaces. The engine never accepts it alone.
4. `task reverify <c>` runs at the end of a change, after every open task. It selects the done tasks with a stale path and runs each distinct Verify command and cwd once. It writes the new snapshot only when every group passed and no recorded input changed during the runs. It never reopens a task and never commits. The archive commit takes the evidence.
5. A failed run is one attempt, whatever the number of tasks. At `[loop] max_attempts`, a human decides.
6. A gate or an archive approval with a time equal to or before the newest verification is stale.
7. Exception to ADR-014. "What stops" lists new gate features. This ADR adds one command, `task reverify`, the two rules of item 3, and a `next` route that repairs them. It also changes when the gate is due: a tie with the newest verification now makes it due, as item 6 says. It adds no flag, no config field, no tracked file, and no grammar.

## The guarantee

At the archive stop of the managed loop, each done task with `kind: command` meets one of two conditions:

- Its evidence equals the tree.
- Its unchanged Verify passed once on a tree whose recorded inputs did not change during the run, and its evidence records that tree.

The guarantee does not cover:

- an input that no evidence records,
- tasks with `kind: manual`,
- the native `archive` command.

CI `gate --rerun` covers the tasks closed in a git range. It is not a full rerun of a change.

## Consequences

- A change that edits a shared file in many tasks runs each Verify group once, at the end. It writes no evidence-only commit.
- A regression that a later task causes in an earlier task shows at the end of the change, not after the later task.
- A run that fails in one group runs the passing groups again on the next try. No result cache exists.
- A Verify that later work makes obsolete fails at the end. A human decides. Nobody weakens the Verify to pass.
- An edit of the `Files:` list of a done task, with no other change, selects nothing. This was already true.
- Without git, earlier snapshots of a task are not kept. Git history keeps them otherwise.
- `stale_catches` falls to zero for new changes. The metrics spec marks it deprecated.

Refs: ADR-004, ADR-012, ADR-014, REQ-CHK-003, REQ-CHK-026, REQ-TASK-020, REQ-TASK-021, REQ-LOOP-008, REQ-LOOP-025, REQ-LOOP-026, REQ-LOOP-027, REQ-LOOP-028
