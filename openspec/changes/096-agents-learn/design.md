# Design

## Context

`next` picks each action from the files. No action names a skill, and no step reads why a task came back. ADR-017 decides both. The code that changes: `src/loop/next.ts`, `src/config.ts`, `src/handoff/handoff.ts`, `src/git/commit.ts`, and the command table. The new code sits in `src/learn/`.

## Decisions

- D1 One module, `src/learn/records.ts`, reads and writes both folders: `.ctx/ran/<change key>/<moment>-<key>.json` and `.ctx/lessons/<key>.json`. The key is the first 6 hex digits of a sha256 of the time, the change, the kind, and the text, as for a question. Each record is a file of its own, so two branches never conflict (ADR-016).
- D2 `src/loop/next.ts` alone decides when a step is due. `ran` and the learn answers call `decideNext` for the change and compare the action and the name. So an agent cannot record a review ahead of time, and no second copy of the rules can drift (ADR-017).
- D3 `next` keeps its ten keys. The name of the skill sits in the command and in the reason. Each printed command names its change with `--change`, so it also works with several active changes. The two new actions are `skill` and `learn`. An older skill file stops at an action that it does not know and prints the reason. So the reason ends with the command that refreshes the skill (ADR-006).
- D4 The review and the learn step come before the reverify and the gate. A review leads to edits, and edits make evidence stale. So one reverify and one gate at the end are enough (ADR-015).
- D5 A record counts when it is newer than the newest rejection of its stage. After a rejection the reason starts with the words of the owner and says to repair that first. Without this, the reviewers would read the rejected version again (ADR-017).
- D6 An experience is a reopen, a cap question, a rejected plan or archive question, or a note. A reopen whose reason starts with stale evidence is none, in each spelling that the history holds. The engine does not group reasons. The agent looks for a fault that came back (ADR-017).
- D7 Each answer lists the keys of the notes that the step showed. A note that no answer lists belongs to the next learn step of any change. So a note after the approval is not lost, and it does not void the approval (ADR-017).
- D8 The engine does not know the test runner of a project. `learn test` takes the command in `--run`, as a task does with `Verify:`. It must name the file. The Verify runner runs it once (ADR-003). This adds a detail to ADR-017.
- D9 `learn test` refuses a file that `HEAD` holds. So the agent cannot weaken a test that exists. The engine cannot see that the test failed before the fix, and the skill tells the agent to check it (ADR-017).
- D10 `handoff ask` adds the `learned:` lines. The command that `next` prints stays short, and no text of an agent goes through the quotes of a shell (REQ-CLI-010).
- D11 A proposal ends by a fact: a change folder ends with its key, or a drop file exists. The name exists from the first command of the plan, so a session that stops early loses nothing. `cloneChanges` of 094 already lists the names in each place. It runs only when no change is active, so the loop of a change pays nothing (ADR-016).
- D12 This change is a trial of the lanes (ADR-016). Its rules:
  - Each agent gets its worktree and the word "run". It gets no brief and no lane.
  - The lead starts no task ahead of the order that `next` gives.
  - The lead reviews each lane before its merge.
  - The build clock runs from the approval to the pass of the last task. The time of a lane runs from its first `task start` to its last `task done`. The record holds both.
  - The record also holds the review and merge time of the lead, the faults of each lane, and each step by hand. The lead fills in the last numbers before the reverify.
  - A slow lane makes the ratio look better. So the record also gives the build clock next to the 41 minutes of 095.
  - When the build takes more than 0.7 of the summed lane times, the record says where the time went. The planner and a shorter review then come before each new feature for several agents.

## Lanes

| Lane | Needs | Files that it owns |
| --- | --- | --- |
| 1 Records | Nothing | `src/config.ts`, `src/learn/records.ts` |
| 2 Next | Lane 1 | `src/loop/next.ts` |
| 3 Notes | Lane 1 | `src/cli/learn.ts` and the command table |
| 4 Archive and proposals | Lane 1 | `src/handoff/handoff.ts`, `src/git/commit.ts`, `src/cli/workflow.ts`, `src/learn/proposals.ts` |
| 5 Skill | Nothing | `skills/specctx-run/SKILL.md` |
| 6 Answers | Lanes 2 and 3 | `src/cli/learn.ts` and the command table |
| 7 Start of a proposal | Lanes 2 and 4 | `src/loop/next.ts` |
| 8 Close | All | The full loop and the docs |

Lanes 1 and 5 can start at once. After lane 1, lanes 2, 3, and 4 can run together. Then lanes 6 and 7 can. The longest chain is lanes 1, 2, 6, and 8, with 10 of 16 tasks.

## Risks / Trade-offs

- The engine proves that a step ran. It cannot prove that a review was good. The result text is there for the owner to read.
- An agent that has no such skill can write "not available" and go on. The skill says to write the truth. The owner sees the file, not a stop.
- The learn step comes in each project with a reopen, also with no `[skills]`. It costs one short step for each such change. ADR-017 has the rule that removes it after five changes with no use.
- A project that upgrades and keeps the old skill files stops once at `skill` or `learn`. The reason and the changelog hold the command.
- The stop rule of ADR-017 needs a date. The lead judges it at the archive of change 101.
- `--run` runs a command that the agent wrote. A Verify in a task line does the same today, but the owner approves that one with the plan.
- Two worktrees that run `next` before the plan approval both run the plan skills. This costs time and no conflict.
- `next` reads two more folders. The limit is 20 ms more on this repository.
