# ADR-016 Many agents, one repository

Status: proposed. Date: 2026-12-23. The lead drafted it at the owner's request. The owner decides. Once accepted, it is the only record of direction, order of work, and the 1.0 condition. It replaces those parts of ADR-006 to ADR-011 and ADR-014. The table under "What happens to each record" gives the detail.

## Context

The direction sits in seven records that change each other. An agent must merge them by hand to know the current rule. The last order of work, in ADR-014, is complete with change 091. No record says what comes next.

What the data of this repository says:

- Retrieval works here. `body_recall` is 0.83 against a target of 0.8. Recall within the budget is 0.98.
- Retrieval is weak on a repository without IDs. Recall without the delta cards is between 0.03 and 0.08 on three external repositories.
- The most expensive problem that a project reported sat in the workflow. One consumer spent 42 runs and about 70 minutes on stale evidence (ADR-015). All consumer projects belong to the owner.
- Build time is not the limit. The recorded tasks of change 091 took 18 minutes in total. About 18 hours passed between its first commit and its archive. Plans, reviews, and waits fill the rest.
- Parallel tasks inside one change gain little. A replay of 15 archived changes with three agents gives at most 1.36 times the speed. It counts shared files and group order. It cannot see other dependencies, so the real gain is lower.
- Parallel changes have room. Of 536 task pairs from neighbour changes, 34 share a file. That is 6.3 percent.
- Parallel changes break today. PR #72 and PR #79 both took `REQ-QRY-037`. Two worktrees get the same ID from `id new`. Two branches that each ask a question conflict in `.ctx/questions.json`. Two branches that each write a handoff conflict in `.ctx/handoff.md`.

Other tools start agents. One OpenSpec orchestrator, cflx, uses worktrees and asks a model which changes are independent. Claude Code has an experimental agent team mode with a shared task list. spec-ctx should not compete there. It can give these tools facts that they now guess.

## Decision

1. The product line: "Run several agents on one OpenSpec repository. spec-ctx gives each agent the context of its task, says which work can run together, and proves each result."
2. spec-ctx has three jobs. They replace the two layers of ADR-007.
   - Context. `context <task>` gives an agent with an empty window what the task needs. This stays the base, because each parallel agent starts with an empty window.
   - Coordination. The files declare order, file scope, and shared resources. The CLI checks them and lists the work that can start.
   - Proof. Verify, evidence, and the gate show that a task holds, also after a merge.
3. Changes run in parallel first. Tasks inside one change come second.
4. One rule guards the state files. Two branches with unrelated work merge with no hand edit under `.ctx/`, and no ID has two meanings. A test holds the rule.
5. `CLAUDE.md` drops "one OpenSpec change at a time". Several changes can be active. The archive runs one change at a time, because it writes the main specs, the changelog, and the metrics.
6. A group in `tasks.md` is a sequence. `After:` adds an order and removes none. This keeps the meaning that `next` has today.
7. The CLI reads the other worktrees of the same clone through `git worktree list`. It finds their current tasks with no flag. `--busy` stays for agents on another machine.
8. spec-ctx never starts, watches, or merges an agent. It holds no lock. The facts go out as `--json`, and any orchestrator can use them.
9. A new feature must serve one of the three jobs, name its measure, and answer a problem that a project reported. This replaces the list "What stops" of ADR-014.

## What stays

- No LLM call, no server, no daemon, and no embeddings. The only runtime dependency is `smol-toml` (ADR-001, ADR-003).
- Stable IDs, and evidence as the record (ADR-002, ADR-004, ADR-015).
- Upstream OpenSpec is the authority on the grammar, with the contract C1 to C7 (ADR-014). The new labels are plain text in a task line.
- A human approves each plan and each archive.
- The engine commits only when a project opts in, and never pushes (ADR-012).

## What happens to each record

| Record | Verdict | Reason |
| --- | --- | --- |
| ADR-001 to ADR-005 | Keep | They are rules, not direction. |
| ADR-006 | Keep the rules, close the goal and the phases | The loop shipped. The three alias skills were due to go after one release and still ship. Remove them in 0.9. |
| ADR-007 | Replace the two layers | Retrieval and workflow need each other. The links that retrieval follows come from the workflow. |
| ADR-008 | Close | Its order of work is complete. Keep the trust rule of item 5. |
| ADR-009 | Close | The journal shipped. Its privacy limits stay in force. |
| ADR-010 | Close | Its order of work is complete, and `body_recall` meets the target. |
| ADR-011 | Close | Replace the 1.0 condition. Drop `split`, the file limit, and the bug and feedback records. No user asked for them. |
| ADR-012 | Keep | A commit for each task makes a merge easy to read. |
| ADR-013 | Reject | It needs the records that ADR-011 no longer plans. |
| ADR-014 | Keep decisions 2 to 5, 8, and the contract | Replace the product line, the order of work, "What stops", and the 1.0 condition. |
| ADR-015 | Keep | A merge of parallel work ends with `task reverify` and the gate. |

## Order of work

1. Issue #65. A second `task start` keeps the diff base. Without this, a worktree can lose work when someone removes it.
2. State that is safe across branches. It covers IDs, change numbers, questions, and the handoff. This is outside the scope of issue #81 today, and it must come first.
3. The core of issue #81: the labels `Files:`, `After:`, and `Needs:`, the rules in `check`, and `task ready`.
4. A worker mode and a lead mode in `specctx-run`. A worker runs one task or one change and leaves the handoff to the lead. `task done` warns about a file outside `Files:`. Release 0.9.0 as a preview.
5. A trial. Two agents build issues #61 and #80 at the same time. Then the two halves of change 092 (PR #79) run the same way.
6. Release 1.0.

## The 1.0 condition

Version 1.0 introduces parallel agents as the main feature. It ships when these hold:

- Two agents built two changes at the same time on this repository and on one consumer project. Nobody edited a `.ctx/` file by hand.
- The three pinned external repositories of change 085 pass the contract after `adopt`. ADR-014 waited for an external user, and nobody can schedule that.
- The `--json` output, the exit codes, the config keys, and the three labels have a version and a compatibility promise.

## Measures

| Measure | Today | Target |
| --- | --- | --- |
| Hand edits under `.ctx/` in one parallel merge | 1 to 2 files | 0 |
| IDs with two meanings across open branches | 1, `REQ-QRY-037` | 0 |
| Time from first commit to archive for two changes | The sum of both | At most 0.7 of the sum |
| Task files outside the declared `Files:` | Not known | At most 10 percent |
| `body_recall` on this repository | 0.83 | At least 0.8 |

The review of ADR-014 on 2027-01-30 stays. On 2026-12-23 the repository has 3 stars, 1 fork, 23 unique visitors in 14 days, and no visit from openspec.dev. No issue comes from another person.

Stop rule: the trial of step 5 must reach the 0.7 target. If it does not, steps 1 to 3 stay and the lead mode does not ship. Review time is then the limit. The next record must address it.

## Options

- Keep ADR-014 and add an exception for issue #81. This is cheap. It leaves eight records to merge and no order of work.
- Make spec-ctx an orchestrator that starts agents. This breaks ADR-003 and competes with tools that ship with the agents.
- Only improve retrieval. The targets are met here, and the weak case needs IDs that a stranger does not have yet.

## Consequences

- The README headline and `CLAUDE.md` change after the owner accepts this record.
- Retrieval loses its fixed priority. The `body_recall` measure protects it.
- The evidence comes from one owner and this repository. The trial on a consumer project is the first real test.
- OpenSpec may add its own dependency labels. The labels stay a preview until 1.0, so they can change.

Refs: ADR-003, ADR-006, ADR-007, ADR-010, ADR-011, ADR-014, ADR-015
