## Why

The owner wants agents that call the right skill and learn alone. ADR-017 holds the decision. The facts today:

- `CLAUDE.md` asks for two reviews of each plan. The lead must remember them. In change 095, the architect review found two blockers that the tests and the lead missed.
- The evidence holds more than 100 reopens. No step reads the reasons. Four faults came back.
- A correction from the user lives in one session. No file keeps it.

## What Changes

The user still says only "run".

- `[skills]` in `spec-ctx.toml` lists skills for `plan` and `review` (REQ-LEARN-001).
- `next` names each skill at its moment. The agent runs it and records it with `specctx ran` (REQ-LEARN-002, REQ-LEARN-003).
- The agent notes a correction of the user at once with `specctx learn note` (REQ-LEARN-004).
- `next` asks for one `learn` step for each change that has an experience. The agent answers `none`, `test`, or `propose` (REQ-LEARN-005 to REQ-LEARN-008).
- The archive question lists the lessons (REQ-LEARN-009).
- An open proposal becomes the next change with no request. It still stops for the plan approval (REQ-LEARN-010, REQ-LEARN-011).
- Notes and records travel with the commits of a lane (REQ-LEARN-012).
- The `specctx-run` skill gets the two new actions (REQ-SKL-011).

## Job and measure

Proof.

| Measure | Today | Target |
| --- | --- | --- |
| Reviews that depend on the memory of the lead | 2 for each change | 0 |
| Corrections of the owner in 096 and 097 that a note holds | 0 | All, counted by hand |
| Faults that return after a `test` or an archived proposal | No data | 0 in 097 to 101 |
| New commands that the user must learn | 0 | 0 |

This change is also a trial of the lanes, with agents that get only the word "run" (D12). Its target is a build in at most 0.7 of the summed lane times. It does not replace step 6 of ADR-016.

## Out of scope

- A skill that ships with spec-ctx. The project names its own.
- An edit of a test, a Verify, a skill, or a gate by the agent alone.
- Lessons in the bundle of a task (ADR-013).
- A review of each lane inside the engine (step 5 of ADR-016).
