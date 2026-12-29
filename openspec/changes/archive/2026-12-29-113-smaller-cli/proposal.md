## Why

ADR-016 lets 1.0 ship only when `lint`, `stats`, and the score of the plan are out of the CLI. After 1.0, a promise would hold them there.

- **`lint` is a style rule of this repository.** The linters are a port of another tool. The gate runs them, and the GitHub Action runs them also for a project that never asked.
- **`stats` feeds only `docs/metrics/`.** No command reads its result.
- **The score guesses.** It counts each task as one step and a merge as nothing.

## What Changes

1. **Commands.** `lint tells`, `lint ste`, and `stats` are gone. Each one exits 2 as an unknown command.
2. **Gate.** The lint steps, `gate --markdown`, the key `[gate] markdown`, and the `markdown` input of the Action are gone. `baseline write` records no lint line.
3. **Score.** `lanes` and the plan question no longer print it. `lanes` still names the files that two lanes share. An amendment of ADR-016 takes the score out of decision 5.

An upgrade breaks no project. With the old key, `gate` prints one note and goes on. It ignores old lint lines in `.ctx/baseline.json`, and `baseline prune` drops them.

## Job and measure

Proof (job 3). The gate keeps only the steps that prove a task or a spec.

| Measure | Today | Target |
| --- | --- | --- |
| Commands that 1.0 would promise and no job needs | 3 | 0 |
| Gate steps that check style | 2 | 0 |

## Choice of the owner

**Does the gate also lose the linters?**

- A (recommended): yes, as above. A project that wants the lint runs the scripts of the ste-humanize skill in its own CI.
- B: only the commands go. The gate keeps the lint and `[gate] markdown`. The promise of 1.0 then holds the rules of both linters.

## Choices of the agent

- The linters move from `src/` to `scripts/`, with their tests. The hook and the CI of this repository still use them. The npm package does not.
- The old files in `docs/metrics/` stay as history. A release writes no new one.
- The gate log and the evidence files keep their form.
- The skill keeps the four questions for a plan, and loses the limit of two thirds.

## Out of scope

- The recall benchmark in `scripts/`.
- The compatibility promise of 1.0.
