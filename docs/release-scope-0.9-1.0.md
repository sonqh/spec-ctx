# Proposed scope for spec-ctx 0.9 and 1.0

A developer changes the login form. Which rule applies? Can another agent work while the owner decides how login should work? Did the check still pass after both changes landed?

| Release | What the user gets | What would hold the release |
| --- | --- | --- |
| 0.9 preview | Read one task, see who has it, and take the next safe step. | An agent receives work that still needs an answer, or an upgrade loses a question. |
| 1.0 | Follow a change from a line of code to a requirement, a scenario and the result of a check on the merged code. | A reviewer cannot tell what ran, an integration breaks, or adoption damages a project. |

This is a proposal for the owner. [ADR-016](../decisions/ADR-016-many-agents-one-repo.md) still governs release decisions. The one proposed change to its release conditions concerns projects that already fail OpenSpec validation.

## 0.9 preview

### Give the first useful answer in five minutes

Start the guide with the [login example](getting-started.md#try-it-on-a-toy-project). Put setup for the full task loop later. On an existing project, a developer can try `specctx context src/login.ts` before they edit a file. If the file has no links, show how to find the task or run `specctx query login`. Show the edits from `adopt --dry-run` before asking the developer to add IDs.

Ask a developer new to the project to find the login rule, the source of the rule and a test to run. Start the clock when they open the example. Give them five minutes and no private instructions. Record the first step that needed help. If the guide fails here, fix that step before adding a command.

| What the user wants | Path to show in the guide | Check for the preview |
| --- | --- | --- |
| Read only the cited rules | `specctx context 104/1.3 --direct-only` in this repo | One call returns the task and its two requirements with scenarios at the default budget. |
| Understand a task without citations | `specctx context <task>` | Keep the change and file links. Explain what the agent inferred and what the task actually cites. |
| Start work | `specctx next --json`, then the command it gives | When the action is `start`, use the bundle from `task start`. Skip a second context call. |

[Change 106](verification/106.md) shows 34 cards for 104/1.3 and three with the flag. Keep the flag optional. On the [60 archived tasks from change 085](verification/085.md), no task had a direct citation. The flag returned only the task and a note in all 60 cases. A reader can miss this because `complete` describes the budget.

For a missing ID, a removal or a body that did not fit, put the reason and the next useful command beside the task. Mark a removed rule as old text if the main copy appears. Keep the existing meaning of `complete`. Check the text and JSON against the same cases. Keep `body_recall` at or above 0.8 on the existing repository benchmark.

### Keep a decision from blocking unrelated work

Two cases still fail on [c264e4e8](https://github.com/sonqh/spec-ctx/commit/c264e4e878e502cefa1d513b2e2ea5df565bf28e). Use two worktrees of one clone and an approved plan. Group 2 has `After: 1`. Test each row on a fresh copy.

| Reproduce | Current result | Required result |
| --- | --- | --- |
| A starts 1.1. Before A edits, B runs `specctx handoff ask --task 001/1.1 "Which login policy?"`. | A sees `waiting` in `lanes`. Its `next` still gives `work` and tells A to close 1.1. | Show the question and its worktree. Never send A to work on or close 1.1 while it waits. |
| A closes 1.1 with evidence and commits. B still sees 1.1 open and asks the same question there. | A sees group 2 as ready and `next` gives 2.1. | Hold group 2 until the answer reaches A. Leave an independent group 3 free. |

Use the same question keys and answers in [lane state](../src/lanes/state.ts) and [the next action](../src/loop/next.ts). Cover both cases in [the worktree tests](../tests/lanes/question.test.ts). Also check that a later question leaves earlier work free, a dirty task keeps its edits and an answer releases the right group. A second start of a lane held elsewhere must still fail.

Use `next` for order. A direct `task start` checks holders and file conflicts. Describe the boundary in the preview. Git only shows pushed work from another clone after a fetch. File checks can miss files the plan left out.

Keep future work in issues. If an unapproved plan comes first, show `specctx next --change 002` to select approved change 002. After an agent asks the plan question, plain `next` should offer the free work too.

### Make the upgrade safe

Follow [the migration steps](reference.md#move-an-existing-project) on a 0.8 checkout. Upgrade the CLI, CI and pinned agent commands together. Test one old question, a rejection and two new questions with the same number. The owner must be able to answer the right one by key. Rebuild the handoff without editing tracked state by hand. Retire the three skill aliases with a migration note that names `specctx-run`.

Before the preview, complete the real work in step 6 of ADR-016. [PR 87](https://github.com/sonqh/spec-ctx/pull/87) and [PR 88](https://github.com/sonqh/spec-ctx/pull/88) give the pair here. Repeat with two real changes on a consumer project. Record any duplicate start, manual edit under `.ctx/`, collision or wait for an owner. Fix any unsafe dispatch before release.

Ask the maintainer which decision the tool helped them make. Record one example, such as a conflict they caught before editing or a change they could finish while another waited. If the consumer sees no useful gain, stop adding lane features under the ADR stop rule.

## 1.0

### Show the reviewer what survived the merge

Extend the [login demo](../scripts/try.sh). One agent changes the login prompt and asks the owner which policy applies. A second agent changes independent account settings. Show the second change making progress while the first waits. Once the owner answers, finish both changes and run the following checks on the combined tree.

1. Run `specctx impact src/login.ts --archived` to find the task and its check. Read `specctx context add-mfa/1.3 --direct-only` for the cited rule and its scenarios. Link the reviewer to the source lines.
2. Run `specctx gate --strict`. Run `specctx gate --strict --rerun --base <base>` separately on trusted code. Use the commit before either change as the base. A rerun with no closed tasks proves nothing about these tasks.
3. In a disposable copy, break the login behavior while leaving its tags intact. Show a failing rerun with the task ID, failed command and a way to repeat it. Restore the behavior and show the same command pass.

The current demo checks for a string. For 1.0, use a test that submits a valid password, sees a prompt for a second factor and enters a valid code. The test must fail if the form opens a session too early.

Add a second scenario for an expired code. Leave out its test tag first. Expect `scenario-untested` from the strict gate. Then tag both scenarios and skip the second test. In a local example on c264e4e8, both gates passed and Node reported one pass and one skip.

Have the review skill combine the CLI output and the test report in the pull request. In the skipped case the reviewer should see this summary.

```text
src/login.ts    add-mfa/1.3    REQ-UA-004
Rule            Ask for a second factor after a valid password.
Check           node --test tests/login.test.js
Merged result   SCN-UA-004-1  Valid code     Passed
Merged result   SCN-UA-004-2  Expired code   Skipped
```

Enable the second test and check that an expired code cannot open a session. Only claim a scenario passed when a runner identifies it. A tag gives a link. A passing command gives an exit code. With no test report, say that the test count is unknown. Rename the README column "Passing checks" to "Tasks with command evidence" to match [the calculation](../src/stats/stats.ts).

For [issue 83](https://github.com/sonqh/spec-ctx/issues/83), start with one optional runner example. When a project requires a named scenario, the example must fail on a missing, empty or fully skipped result. Test a normal pass and an assertion failure too. Keep build and lint commands valid. Defer the general report format, pinned source excerpts and benchmark profiles of [PR 79](https://github.com/sonqh/spec-ctx/pull/79).

### Give integrations a stable contract

Publish the supported JSON fields and action values, exit codes, config defaults and `After:` grammar together. Tie that contract to the CLI major version. Test an existing 0.9 client against the 1.0 candidate. Document the migration for each difference. For 1.x, allow optional fields. Reserve a major version for a changed meaning, removed field or new action that an existing client cannot handle safely.

### Protect projects that already have warnings

Keep the [OpenSpec contract](../decisions/ADR-014-openspec-companion.md#compatibility-contract) on clean fixtures. For the three pinned projects only, propose replacing the demand for a clean final tree with a check that adoption adds no fault. This needs an explicit amendment to ADR-016 before it can count toward release.

| Project at the [085 pins](verification/085.md#repos-and-labels) | Specs that failed strict before and after | Warnings before and after | New warnings |
| --- | ---: | ---: | ---: |
| interlock | 79 of 104 | 359 | 0 |
| spek | 40 of 56 | 164 | 0 |
| FylloCode | 27 of 70 | 65 | 0 |

The review at c264e4e8 gave the same results on OpenSpec 2.2.0 and 2.4.2. All three projects exited 1 before and after adoption. Repeat with the supported versions at release.

- On a fresh copy of each pin, save `openspec validate --all --strict --no-interactive --json` before and after `adopt` with the scan settings from 085.
- Compare each item by type and ID. Reject a lost spec, a new failure or an added diagnostic. Compare level, path, message and count within each item.
- Check that only the new ID prefixes changed tracked spec text. A second `adopt --dry-run` must exit 0 with no edit. Keep existing warnings visible.

## Cut repeated work in this repository

| Work | Smallest useful path |
| --- | --- |
| Bug with no change to a requirement | Write a failing test, fix the bug, open a PR. Use this path for the two question faults. |
| New behavior | Approve the proposal once. Use a focused Verify per task. Review the risky behavior before the last task. Keep the merge decision with the owner. |
| Two changes | Give each agent a whole change. Archive one at a time. Keep each change note separate. Give one maintainer the README totals, daily metrics and changelog at release. |

The two branches of PRs 87 and 88 shared exactly those three files. All three conflicted before [the update from main](https://github.com/sonqh/spec-ctx/commit/e4a973f8234aa2d80bd4e882edcc55fe2c80a045). No source file conflicted.

For new tasks, move the full local suite out of Verify and the archive instructions. Run it once on the final tree before push, through the hook when enabled. Keep the PR jobs and the rerun of each distinct Verify command and working directory. Leave old evidence intact.

Use the next five comparable PRs to decide whether to keep these workflow edits. Read existing logs. Track conflicts in the three shared files, review rounds, time from ready for review to merge and the wait for the owner.

Measure the time from the end of the last code job to the end of rerun. Count zero if rerun ends first. The gaps on the last PR runs were [240](https://github.com/sonqh/spec-ctx/actions/runs/51603173656), [230](https://github.com/sonqh/spec-ctx/actions/runs/51614031013), [207](https://github.com/sonqh/spec-ctx/actions/runs/51634176114) and [71 seconds](https://github.com/sonqh/spec-ctx/actions/runs/51637736663). Aim for a median under 90 seconds and zero conflicts in the three files. Investigate any missed regression before keeping the change. Keep this trial separate from the release checks.

## Order of work

1. Fix the two question faults together and verify the upgrade from 0.8.
2. Shorten the first run and try the workflow edits above. Collect the consumer result before 0.9.
3. Use the preview to test the login demo, the optional runner and the public contract. Settle the adoption condition with the owner before 1.0.

Keep [issue 82](https://github.com/sonqh/spec-ctx/issues/82) open until shorter cards reduce follow-up reads on real work. Use `lanes` and `next` for [issue 81](https://github.com/sonqh/spec-ctx/issues/81). Leave agent launch, locks and merges to the caller.
