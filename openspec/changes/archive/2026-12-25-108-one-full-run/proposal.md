## Why

Two agents built changes 105 and 106 at the same time on 2026-12-24. The last code commit came ten minutes after the first plan. Both pull requests could merge 51 minutes later.

- **Four full test runs here took 25 minutes.** The `specctx-run` skill puts the full CI run into the last task, and the archive steps repeat it. So does the `rerun` job on GitHub.
- **A conflict in three text files took 20 minutes.** Each change edits `CHANGELOG.md`, `README.md`, and the metrics file of the day. The second pull request needed all tests again.

The owner reported a loop of review and repair with no clear gain.

## What Changes

1. **Tests.** A Verify runs only the tests of its task. The full run comes once here, before the push, and once on GitHub. The skill says the same to every project.
2. **Shared files.** `CHANGELOG.md` and the numbers in `README.md` and `docs/metrics/` change only at a release. The proposals and pull requests give the release notes.
3. **Archive.** Six of nine steps go. `check --strict` stays, before and after, and the full run comes last. `docs/verification/` gets a file only for a measurement or a known limit.
4. **Review.** One review comes before the full run. Only a wrong result opens a task again. The pull request lists the rest.
5. **Proposal stop.** `gate` accepts a change that has only its proposal. Change 104 stops there for the owner, and CI turns red.
6. **Direction.** ADR-016 gets the order of work that the owner approved on 2026-12-25. PR #89 can then close.

The process then stays as it is until 1.0, unless a change cannot merge.

## Job and measure

Coordination. This change follows its own rules, so its pull request gives the first numbers.

| Two changes at the same time | 105 and 106 | Target |
| --- | --- | --- |
| Full test runs, pull requests included | 11 | 4 |
| Files with a conflict | 3 | 0 |
| Minutes from the last code commit until both can merge | 51 | 20 |

## Choices of the agent

- The full run comes after the archive, because tests here read the specs. A late fault needs one more commit.
- The evidence no longer shows a full run. The pull request does.
- `## Unreleased` on `main` misses new changes until a release.

## Out of scope

- Faster tests, and fewer GitHub jobs.
- The end of `lint`, `stats`, and the plan score.
