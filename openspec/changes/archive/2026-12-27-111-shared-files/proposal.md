## Why

Two agents build two changes at the same time. `lanes` says how many lanes can start. It does not say which two get in each other's way.

- A rehearsal used two real plans of a consumer project, with 8 and 22 open tasks. The second agent waited until the first change was complete. Two agents took 30 steps, the same as one agent.
- One file in the first group of both plans was enough for that. With the shared tasks in later groups, the same work took 22 steps.
- Nobody sees it before the start. `lanes` shows both groups as ready. `check --strict` compares the files of one change only.
- Three tasks got in the way only because their text says "Do not edit", with the file name in a code span.

ADR-016 already asks for this. Its table of measures wants each shared path of two active changes before the build.

The same record has a last condition for release 0.9.0. Two agents build two changes of a consumer project at the same time. Such a run took place on 2026-12-25, and the record does not say so.

## What Changes

- `lanes` prints each file that keeps two lanes from running at the same time, with the tasks that name it. The two lanes can belong to two changes. An order between the two lanes removes the line.
- The planner of `specctx-run` moves such a task into a later group. It writes a file that a task must not change without a code span.
- ADR-016 records the run of 2026-12-25 as the proof of the last condition. It also says what the run does not prove, because that project used release 0.8.0. The trial with the new commands comes after 0.9.0 and before 1.0.

## Layer and benefit

Coordination (ADR-016, job 2). The measure: a planner follows only the lines of `lanes` on the two real plans. The rehearsal then needs no wait, and 22 steps in place of 30.

No new command, no new option, and no new step for a user.

## Out of scope

- The release of 0.9.0. The owner decides on it alone.
- A finding of `check --strict` for two changes. Two changes may share a file, and that is no fault.
- A change to `lanes --json`. It already has the files of each lane.
- The plans of the consumer project.
