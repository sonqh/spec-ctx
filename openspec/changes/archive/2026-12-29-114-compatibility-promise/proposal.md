## Why

ADR-016 asks for a version and a compatibility promise before 1.0. They cover the `--json` output, the exit codes, the config keys, and the `After:` line. Today no page holds a promise. A few tests check single commands, but none records a whole surface.

`gate --json` also prints plain text, although its help promises one JSON document.

## What Changes

1. **One page.** `docs/compatibility.md` holds the promise. It starts with version 1.0.0.
2. **The version is the package version.** `specctx --version` prints it. Inside 1.x, these four keep their names, types, and meanings. A release can add an optional field, command, flag, or key. A removal needs 2.0.
3. **A record and a test.** A file lists the four surfaces, with types and defaults. The test fails when an entry goes away or changes.
4. **`gate --json`** prints one JSON object.

Text output, stderr, and the wording inside a field can still change.

## Job and measure

Coordination (job 2). An orchestrator reads this output.

| Measure | Today | Target |
| --- | --- | --- |
| Surfaces with a record that a test compares | 0 of 4 | 4 of 4 |

## Choices of the owner

1. **Which `--json` output does the promise cover?**
   - A (recommended): each command that an agent uses in the loop or to read. `init`, `adopt`, `baseline`, and `build` stay out. We can add them later.
   - B: every command.
2. **Can a 1.x release add a rule that fails `check` or `gate`?**
   - A (recommended): no. A new rule starts as a warning and becomes an error in 2.0. A rule of upstream OpenSpec is the exception.
   - B: yes, with a line in the changelog. An upgrade can then break a user's CI.
3. **Can a 1.x release add an `action` to `next`?**
   - A (recommended): only behind a config key that is off by default, as with `[skills]`. An orchestrator stops on an unknown action. A new `state` is free.
   - B: yes, in any release.

## Choices of the agent

- No version field inside the JSON. `query` and `lanes` print a list, which has no place for it.
- The build waits for change 113, because both edit `gate`.

## Out of scope

- `lint`, `stats`, and the plan score. Change 113 removes them.
- The files under `.ctx/`. REQ-GOV-035 covers an upgrade.
- A warning for an unknown config key.
