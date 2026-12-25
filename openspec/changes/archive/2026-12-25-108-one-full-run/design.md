# Design

## Context

The numbers of the proposal come from the commits, the logs of GitHub Actions, and the local logs of 2026-12-24. The times are in UTC.

| Time | Event |
| --- | --- |
| 16:51:41 | First plan commit, of change 105 |
| 17:01:52 | Last code commit, of change 105 |
| 17:00:10 to 17:25 | Four full runs on one machine with four cores, one after the other |
| 17:25:58 | The CI of pull request #87 starts |
| 17:32:25 | #87 merges, and #88 has a conflict in three files |
| 17:52:28 | The CI of #88 is green again |

The 11 full runs are five on the machine and six on GitHub. The `code` jobs and the `rerun` job each made one for each of three pushed heads. For the next two changes, count the same runs. Take the time from the last code commit to the end of the last green CI.

## Decisions

- D1 The skill puts the full run at the `gate` action, before the command `gate --strict`. A passing gate moves `next` to the archive question. So the tests end first, and a session that stops between the two runs them again. A project whose agent archives with no question can move the run into its archive steps. In this repository the run comes after the archive commit, because tests here read `openspec/specs/`. It changes decision 5 of ADR-016.
- D2 `src/validate/findings.ts` drops the one finding, and `src/planning/state.ts` says when. The validator keeps its verdict. So `archive` still refuses, and the comparison with OpenSpec in ADR-014 holds.
- D3 The step `upstream` still fails on a change with only its proposal, because OpenSpec fails there. The reference says so. ADR-014 makes OpenSpec the authority.
- D4 No rule of `check` looks for a full run in a Verify. The agents wrote it there because the skill said so, and the skill now says the opposite. It creates no ADR.
- D5 The release notes come from the archived proposals and the pull requests. The pull request names each step that a user must take after the upgrade, because the changelog no longer collects these steps. It changes decision 10 of ADR-016.
- D6 ADR-016 gets the new order of work in its text, and one amendment with the reasons. The headline of 1.0 stays as it is. The proposal for context without IDs asks the owner about it.
- D7 The pre-commit hook drops the OpenSpec CLI. That CLI refuses the proposal commit. `check --strict` holds the native validate, and the weekly check compares it with OpenSpec (ADR-014).

## Lanes

- First: nothing. The three tasks share no file.
- Independent: all three.
- Shared files: none.
- One group is enough. The tasks are small, and one agent builds them.

## Risks / Trade-offs

- The evidence no longer shows a full run. The pull request shows it.
- A failure after the archive needs one more commit.
- `## Unreleased` on `main` misses new changes until a release.
- A project with no CI and no archive step for its tests depends on the agent at the `gate` action. Before, the last task held that run and its evidence.
