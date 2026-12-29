# Design

## Context

- `gate`, `baseline write`, `baseline prune`, and the ratchet import `src/lint/`. So the gate changes before the linters move.
- The Action of an older tag runs the newest package by default, and it passes `--markdown` on each run.
- `init` wrote `markdown = []` into each project until now.
- `next` reads the last line of `.ctx/gate-log.jsonl`. The footer of `task start` uses the size of the spec text from `src/stats/`.

## Decisions

- D1 The gate loses both lint steps, the key `[gate] markdown`, and the input of the Action. The owner chose this on 2026-12-29 (ADR-016).
- D2 `gate --markdown` still parses, and the help does not name it. Without this, an Action at an older tag exits 2 with the next release. It gives the same note as a key with a glob. An empty list gives no note, because the project loses nothing (ADR-016).
- D3 The reader of the baseline skips each `lint` line of an older release. So these lines are no debt, and no comparison sees them. `baseline prune` removes them and counts them (ADR-016).
- D4 The linters move to `scripts/lint/` and run on Bun, as the other scripts do. They stay the check of the writing style here (ADR-005, ADR-001).
- D5 The size of the spec text moves to `src/graph/`, because `task start` is its only reader (REQ-TASK-002).
- D6 `bundle_chars` stays in the evidence. A field that goes away would change the form of each new evidence file for no gain (ADR-004).
- D7 ADR-016 gets an amendment. Decision 5 loses the score, and the order of work names it as gone (ADR-016).

## Lanes

- First: the gate, because it imports the linters.
- Independent: `stats` and the score, except for `src/cli/commands.ts` and the help text.
- Shared files: `src/cli/commands.ts`, `src/cli/help.ts`, and the help goldens. The last task owns the docs.
- One group is enough, because one agent builds the change and most tasks share these files.

## Risks / Trade-offs

- A project that used the lint in the gate loses it with the upgrade. The note says so on each run.
- A script that calls `specctx lint` or `specctx stats` fails with exit 2. The release notes name the replacement.
- An agent gets no number for the split of a plan. The four questions, the lanes, and the shared files stay.
