## Why

Users of 0.6.0 filed seven bug reports: #35, #36, #37, #38, #39, #40, and #43. A failed Verify hides its cause. `status` and `next` disagree on the current task. An upgrade loses old questions. A short task number fails. A long requirement passes `check --strict`. The package name does not run as a command. Two docs omit a fact about the linters. The section below lists the cost of each one.

## What Changes

- `task done` writes the full output to `.ctx/local/verify.log`. A failure prints `full output: .ctx/local/verify.log` before the refusal line (REQ-TASK-011).
- `package.json` gets a second executable, `spec-ctx` (REQ-DIST-019).
- `status` reads `current` from `.ctx/current.json` first (REQ-HND-003).
- Every command that writes `questions.json` runs the migration first (REQ-HND-002).
- A task number with no change key resolves when exactly one active change holds it. Two or more matches print the full IDs (REQ-TASK-012).
- `check --strict` gains the rule `spec-length` with a file, a line, and the limit (REQ-CHK-012). The gate scenario follows (REQ-CLI-005).
- `help gate` and the reference name the skipped rule (REQ-CLI-011). The reference names the oracle commit of the lint port (REQ-LINT-001).

## Layer and benefit

- #43 SCX-02, layer 2 loop. The agent reads the cause of a failed Verify in one file. Today it reruns the command by hand.
- #35, layer 2 loop. `task start 1.1` works. Today the agent loses one turn on `no task 1.1`.
- #39, layer 2 loop. `status` and `next` agree on the current task.
- #38, layer 2 handoff. Old questions survive the upgrade. Today they are lost.
- #36, the checks that keep the links true. The agent sees a long requirement in `check --strict` after each task. Today it sees it only at the gate.
- #43 SCX-01, distribution for the stranger path of ADR-008. The command with the package name runs.
- #40 and #37, docs of the gate and the linters. The reader learns what the gate skips and which skill version the port matches.

## Out of scope

- Issue #42. It is a review with roadmap items, not a bug. Its items need decisions of the owner.
- A port of the three shape rules of ste-humanize 0.4.0. ADR-006 item 9 moves the linters out of the engine.
- A config key for the gate lint skip.
