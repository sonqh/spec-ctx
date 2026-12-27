## Why

Release 0.9.0 waits for a few loose ends. Each one touches a person who tries spec-ctx, or who upgrades it.

- ADR-016 asks for a test of the upgrade from 0.8.0, and none exists. A trial by hand on 2026-12-26 opened one project at 23 moments of its work. At 22 of them this version gave the next action of 0.8.0. The other one is the earlier plan question of change 104. From 20 moments in the middle, this version also finished the change.
- The README tells the story of an online shop. The guide still uses a login with codes. The owner found that one hard to understand.
- `init` installs three skills that only say "run `specctx-run`". ADR-016 removes them in 0.9.
- A person renames or moves a change folder. `context` then stops with an internal error, because the index does not see the move.

## What Changes

- A test opens the project that 0.8.0 left, at each recorded moment, and checks the next action. From the moments in the middle it also works on until the archive.
- The guide uses the shop of the README. The README test reads the shop from the guide, so only one text holds it.
- `init` installs `specctx-run` alone. It deletes nothing in a project, and the old copies still work.
- The index records the path, the size, and the time of each file. A move, a rename, or a restored old copy then gives a new index.

The pull request also repairs two small faults that change no requirement. `task start` asks for an ID in a project that has none. `check` skips two rules for a capability with the name `archive`.

## Layer and benefit

Context and proof (ADR-016, jobs 1 and 3). The measures:

- Each recorded moment of 0.8.0 passes the test.
- The README and the guide show one project.
- `init --skills` writes 2 files, not 8.
- `context` gives the right answer after a move.

No new command, no new option, and no new step for a user.

## Out of scope

- The trial with two agents on a consumer project, and the release.
- `stats --write`. ADR-016 takes `stats` out of the CLI before 1.0.
- A command that deletes the old skill folders of a user. The release notes name them.
