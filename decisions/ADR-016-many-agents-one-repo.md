# ADR-016 Many agents, one repository

Status: accepted. Date: 2026-12-23. The owner accepted it in session on 2026-12-23. The lead drafted it at the owner's request. It is the only record of direction, order of work, and the 1.0 condition. It replaces those parts of ADR-006 to ADR-011 and ADR-014. The table under "What happens to each record" gives the detail.

## Context

The direction sits in seven records that change each other. An agent must merge them by hand to know the current rule. The last order of work, in ADR-014, is complete with change 091. No record says what comes next.

What the data of this repository says:

- Retrieval works here. `body_recall` is 0.83 against a target of 0.8. Recall within the budget is 0.98.
- Retrieval is weak on a repository without IDs. Recall without the delta cards is between 0.03 and 0.08 on three external repositories.
- The most expensive problem that a project reported sat in the workflow. One consumer spent 42 runs and about 70 minutes on stale evidence (ADR-015). All consumer projects belong to the owner.
- Build time is not the limit. The recorded tasks of change 091 took 18 minutes in total. About 18 hours passed between its first commit and its archive. Plans, reviews, and waits fill the rest.
- Old plans leave little to run in parallel. A replay of 15 archived changes with three agents gives at most 1.36 times the speed. It counts shared files and group order, and it cannot see other dependencies. In the changes with two or more groups, the longest group holds 63 percent of the task time. Nobody wrote these plans for several agents.
- Parallel changes have room. Of 536 task pairs from neighbour changes, 34 share a file. That is 6.3 percent.
- Parallel changes break today. PR #72 and PR #79 both took `REQ-QRY-037`. Two worktrees get the same ID from `id new`. Two branches that each ask a question conflict in `.ctx/questions.json`. Two branches that each write a handoff conflict in `.ctx/handoff.md`.

The owner named two problems on 2026-12-23. An agent does not know what the others do, so their work overlaps. The plan does not divide the work, so few agents can run at once.

A trial shows that git already holds the first answer. From one worktree, a short script found the task that runs in a second worktree. It also found the finished task on a branch that is not merged. No agent sent a message. Yet `task start` of 0.8.0 lets a second agent start a task that already runs.

Other tools start agents. One OpenSpec orchestrator, cflx, uses worktrees and asks a model which changes are independent. Claude Code has an experimental agent team mode with a shared task list. spec-ctx should not compete there. It can give these tools facts that they now guess.

pstack by Lauren Tan is a set of agent skills under the MIT license. This record read it at commit `48669ee` of `cursor/plugins`. Its plan names the dependency graph and the files that each pull request may touch. One owner carries each pull request. A coordinator watches the agents. All of this is text that a model reads and follows. We found no tool in it that checks two scopes for a shared file. One of its own principles says "Instructions are not concurrency control".

Spec Kitty 3.2.7 fills a part of this gap already. Each work package names its files. The tool computes lanes from them with no model, refuses packages whose files overlap, and guards each commit. This record read its package from PyPI. It works in its own spec format, and it also creates the worktrees and merges them. Its lanes come from the packages of one mission. We found no lane that spans two missions, and no mention of OpenSpec.

So lanes from file scopes are not new. These parts are open for an OpenSpec project:

- Overlap between changes, not only inside one.
- Overlap on a requirement, through the IDs, before any code exists.
- Facts that any orchestrator can read, with no move to another spec format.

## Decision

1. The product line: "One command gives your coding agent the specs for its task. spec-ctx also says which work several agents can do at the same time, and proves each result."
2. spec-ctx has three jobs. They replace the two layers of ADR-007.
   - Context. `context <task>` gives an agent with an empty window what the task needs. This stays the base, because each parallel agent starts with an empty window.
   - Coordination. The plan declares the order, and its task lines name the files. The CLI checks both and hands out the work that can start.
   - Proof. Verify, evidence, and the gate show that a task holds, also after a merge.
3. The unit of work for one agent is a lane. A lane is one group in `tasks.md`, or a whole change. The tasks of a lane run in order. A group waits for all earlier groups. One `After:` line under its heading replaces that order. The files of a lane are the paths that its task lines name. Lanes that share a device need an `After:` line, which also waits for the merge. This adds no grammar.
4. The plan divides the work. The planning step reads the current lanes of all active changes before it writes a new spec. It then writes lanes that share no file. It answers four questions:
   - What must finish before the lanes split, such as a shared interface?
   - Which lanes are independent?
   - Which shared file can one lane own, or can we split it?
   - Is one lane enough? If so, say why.
5. The CLI shows the lanes of the plan and the files that force a wait, and the model improves the split. The docs go to one last lane. No lane holds the full CI run. The human sees the lanes at the plan stop and approves the split with the plan.
6. Overlap also has a check at the level of the spec. Two active changes that modify one requirement need an order between them. `check` reports the pair.
7. Each agent sees the others with no message. One command, `specctx lanes`, derives the state of each lane from git and the files: waiting, ready, running, done on a branch, or merged. It reads the worktrees of the clone and the branches that git knows. For the changes of its own worktree, it also names each file that keeps two lanes from running at the same time, with the tasks. `task start` prints the running lanes and their files. It refuses a task whose lane runs in another worktree or is done on another branch. `next` gives each worktree a free lane, so no lead has to hand them out. It stops an agent once before a new lane when another agent waits for the work that opens it. The stop names the merge. The run journal tells `next` who waits.
8. The state comes from facts, not from what an agent says. A lane counts as done when each of its tasks has evidence. For an agent on another machine, the facts arrive with a pushed branch and a `git fetch`.
9. Each writer has its own file. Two branches with unrelated work merge with no hand edit under `.ctx/`, and no ID has two meanings. A question gets a file of its own. The handoff becomes a view that a command rebuilds. A test holds the rule.
10. `CLAUDE.md` drops "one OpenSpec change at a time". Several changes can be active. The archive runs one change at a time, because it writes the main specs.
11. spec-ctx never starts, watches, or merges an agent. It holds no lock. The lane code of Spec Kitty has about 6,900 lines, and much of it creates, rebases, recovers, and merges worktrees. That cost is the reason. The facts go out as `--json`, and any orchestrator can use them.
12. A new feature must serve one of the three jobs, name its measure, and answer a problem that a project reported. This replaces the list "What stops" of ADR-014.

## What stays

- No LLM call, no server, no daemon, and no embeddings. The only runtime dependency is `smol-toml` (ADR-001, ADR-003).
- Stable IDs, and evidence as the record (ADR-002, ADR-004, ADR-015).
- Upstream OpenSpec is the authority on the grammar, with the contract C1 to C7 (ADR-014). The `After:` line is plain text under a group heading.
- A human approves each plan, on the proposal alone, and each archive. A project can put the archive into the pull request. Then the merge is the approval.
- The engine commits only when a project opts in, and never pushes (ADR-012).

## What happens to each record

| Record | Verdict | Reason |
| --- | --- | --- |
| ADR-001 to ADR-005 | Keep | They are rules, not direction. |
| ADR-006 | Keep the rules, close the goal and the phases | The loop shipped. The three alias skills were due to go after one release and still ship. Remove them in 0.9. |
| ADR-007 | Replace the two layers | Retrieval and workflow need each other. The links that retrieval follows come from the workflow. |
| ADR-008 | Close | Its order of work is complete. Keep the trust rule of item 5. |
| ADR-009 | Close | The journal shipped. Its privacy limits stay in force. `next` reads it too, to see who waits. |
| ADR-010 | Close | Its order of work is complete, and `body_recall` meets the target. |
| ADR-011 | Close | Replace the 1.0 condition. Drop `split`, the file limit, and the bug and feedback records. No user asked for them. |
| ADR-012 | Keep | A commit for each task makes a merge easy to read. |
| ADR-013 | Reject | It needs the records that ADR-011 no longer plans. ADR-017 holds the smaller answer. |
| ADR-014 | Keep decisions 2 to 5, 8, and the contract | Replace the product line, the order of work, "What stops", and the 1.0 condition. |
| ADR-015 | Keep | A merge of parallel work ends with `task reverify` and the gate. |

## Order of work

Steps 1 to 9 are complete with change 109.

1. Issue #65, change 093. A second `task start` keeps the diff base. Without this, a worktree can lose work when someone removes it.
2. State that is safe across branches: IDs, change numbers, questions, and the handoff. Issue #81 leaves this out today, and it must come first.
3. Lanes that agents can see: the line `After:`, the rules in `check`, `specctx lanes`, the free lane in `next`, and the guard in `task start`. In issue #81 the command is `task ready`. Here `lanes` shows the state in each line, so users learn one command.
   After step 3 comes change 096. `next` names the skills to run, and one step for each change learns from its faults (ADR-017). Then comes change 097, one stop for a merge before a new lane. It is an exception to design decision D12 of change 096, which put the planner first after a missed target. A better plan cannot remove that fault.
4. A planner that divides the work: the four questions in `specctx-run` and the templates. The score of the plan came with it, and change 113 took it out.
5. Questions that hold only what waits for them, and one approval on the proposal (change 104).
6. Real work here. Two agents build issues #61 and #80 at the same time, each as a whole change with its own pull request (changes 105 and 106).
7. A question that holds the same work from each worktree of the clone (pull request #90).
8. One full test run for each change, and a short archive (change 108).
9. Context without IDs (change 109). `context` finds the requirements of a task in a repository that never ran `adopt`.
10. Release 0.9.0 as a preview.
11. Real work on one consumer project with that release. Two agents build two changes at the same time, with no lead. The trial asks which decision the tool helped with.
12. Release 1.0.

The worker mode, the lead mode, and the trial with a control run are gone. The amendment of change 104 says why.

## What we take from pstack

| Idea in pstack | Use here |
| --- | --- |
| Separate shared state before you serialize it | Decision 9. One file for each writer. |
| The checkpoint before a fan-out | Decision 4. The four questions of the planner. |
| One owner for coupled work | Decision 3. The lane, not the task, goes to an agent. |
| Judge an agent by its side effects | Decision 8. Evidence and commits, not a status text. |
| Somebody who did not write the code verifies it | One review of each finished change, before its full test run. |

We do not take these:

- The choice of models, the care of pull requests, and the loops. They belong to the orchestrator.
- "Never block on the human", as a rule for each decision. A question to the owner is a real decision. It comes early and holds only the work that needs it.
- A dependency on pstack. It is one of the orchestrators that can read `specctx lanes --json`.

For our own development, single skills such as `architect`, `interrogate`, and `blast-radius` fit the plan and archive reviews. Do not run `poteto-mode` and `specctx-run` on one change. Both want to own the loop, the commits, and the stops.

## The 1.0 condition

Version 0.9.0 ships when these hold:

- A test opens a project that version 0.8.0 left in the middle of its work, and each state reads right. This is `tests/gov/upgrade.test.ts`.
- On the three pinned external repositories of change 085, with no `adopt`, `context` finds at least 95 percent of the labelled requirements. It changes no file that git tracks.
- Two changes with separate code merge with no conflict.
- Two agents built two changes at the same time on one consumer project. Nobody edited a `.ctx/` file by hand. The amendment of change 111 has this run.

Version 1.0 leads with context and introduces parallel agents. It ships when these also hold:

- The CLI prints one table of each requirement, its scenarios, and their results, from the JUnit reports of the project. A task does not close when all its tests skip.
- `lint`, `stats`, and the score of the plan are out of the CLI. After 1.0, a promise would hold them there.
- `adopt` adds no new finding on the three pinned repositories. ADR-014 waited for an external user, and nobody can schedule that.
- The `--json` output, the exit codes, the config keys, and the `After:` line have a version and a compatibility promise.

## Measures

| Measure | Today | Target |
| --- | --- | --- |
| Overlap between two active changes that `check` and `lanes` find before the build | None | Each shared requirement and each shared named path |
| Hand edits under `.ctx/` in one parallel merge | 1 to 2 files | 0 |
| Task started twice by two agents | Allowed | Refused when git shows the first start |
| Share of the task time in the longest lane | 63 percent | At most 45 percent for a plan with three lanes |
| IDs with two meanings across open branches | 1, `REQ-QRY-037` | 0 |
| Time from first commit to archive for two changes | The sum of both | At most 0.7 of the sum |
| Tasks that change a file that their line does not name | 39 percent, 59 of 152 | At most 10 percent |
| `body_recall` on this repository | 0.83 | At least 0.8 |

The review of ADR-014 on 2027-01-30 stays. On 2026-12-23 the repository has 3 stars, 1 fork, 23 unique visitors in 14 days, and no visit from openspec.dev. No issue comes from another person.

Stop rule: when step 11 gives no concrete example of such a decision, the lanes get no more features. Version 1.0 then introduces no parallel agents, and spec-ctx stays the tool for context and proof.

## Options

- Keep ADR-014 and add an exception for issue #81. This is cheap. It leaves eight records to merge and no order of work.
- Make spec-ctx an orchestrator that starts agents. This breaks ADR-003 and competes with tools that ship with the agents.
- Let agents send messages to each other. This needs a server or a shared channel, and a message can be wrong. Git facts need neither.
- Only improve retrieval. The targets are met here, and the weak case needs IDs that a stranger does not have yet.

## Consequences

- The README headline and `CLAUDE.md` change after the owner accepts this record.
- Git shows a lane on another machine only after a push and a fetch. Until then the plan is the protection, because its lanes share no file.
- Two agents that start one task in the same moment never both pass the guard. Both can lose, and then each runs `next` again.
- `task start` output now depends on the other worktrees. `context` does not change, so the same files still give the same bytes there.
- Retrieval loses its fixed priority in the order of work. The `body_recall` measure protects it.
- The evidence comes from one owner and this repository. The trial on a consumer project is the first real test.
- OpenSpec may add its own dependency labels. The `After:` line stays a preview until 1.0, so it can change.

## Amendment of change 095

Status: accepted on 2026-12-23. The owner approved it with the plan of change 095, in question 183. The text above holds it. These parts of the first version are gone, each with its reason:

- The label `Files:`. The paths in the task lines decide. In a replay they found 9 of 15 real overlaps. A second list by the same author would miss the same files.
- The label `Needs:`. Lanes that share a device need an `After:` line.
- The flag `--busy`. A pushed branch and a `git fetch` give the fact.
- The flag `--ready`. The state is in each line of `lanes` and in `--json`.

## Amendment of change 097

Status: accepted on 2026-12-23. The owner approved it with the plan of change 097, in question 187. The text above holds it. It replaces the sentence in decision 1 of ADR-009 that only `report` reads the journal.

## Amendment of change 103

Status: accepted on 2026-12-24. The owner approved it with the plan of change 103, in question 198. An independent review found that no build had a control run, so the gain in time has no proof yet.

**The order.** Change 103 repairs three faults of the lanes. Then comes the trial of step 6. Step 5, the lead mode of change 099, and release 0.9.0 wait for its result.

**The trial.**

- One agent builds issues #61 and #80, one after the other. Then two agents build them at the same time.
- Each run has its own clone from one commit, new sessions, and no branch of the other run. Model, tests, and reviewers are the same.
- The clock runs from the first commit to the last archive. It includes reviews, repairs, and CI.
- The ratio is the time with two agents over the time with one agent. It leaves out the wait for the owner. The report shows the total time next to it. This narrows the measure "Time from first commit to archive for two changes".
- The run with one agent comes first. When one issue takes more than 70 percent of its time, the trial stops, because no tool can reach 0.7 then. Another pair of issues takes their place.
- From 0.6 to 0.8, a second pair runs in the other order. The ratio is then the sum of both parallel times over the sum of both serial times.

The amendment of change 104 replaces the trial.

**What the result decides.**

- Above 0.7, change 099 stops under the stop rule.
- At 0.7 or less, two changes at one time are worth keeping. Change 099 still needs a proof of its own, because the trial has no lead and no lanes inside one change.

## Amendment of change 104

Status: accepted on 2026-12-24. The owner approved it with the proposal of change 104, in question 201. The owner saw a loop with much process and little effect. The owner also said that a question to a human is a real decision and no waste.

- **A question holds only what waits for it.** A question on a task holds that task, the later tasks of its lane, and the lanes after it. A question on a change holds the change. `next` gives other free work and names each open question.
- **One page for the approval.** The owner approves the proposal alone, with each choice and a recommendation in it. The agent then writes the spec and the tasks with no second stop. This gives up the look at the lanes in decision 5.
- **The merge is the last decision.** This repository sets `[loop] archive = "auto"`. The archive goes into the pull request.
- **The agent decides the rest.** It makes each choice that is easy to undo, and lists it in the pull request.
- **Less process.** A bug fix that changes no requirement needs a failing test and a pull request, and no change folder. A plan gets a review only when it touches stored data or work at the same time. Each agent takes a whole change.
- **The trial and change 099 are gone.** A trial with a control run costs two builds and proves little for one pair of issues. In the old builds the lanes inside one change gave ratios of 0.82, 0.95, and 0.74. So one agent takes one whole change. PR #79 is no condition for 1.0.
- **The step `learn` is gone.** ADR-017 has the result of its stop rule.

## Amendment of change 108

Status: accepted on 2026-12-25. The owner approved the order of work, and then the proposal of this change in question 204. The change had the number 107 then. Pull request #91 uses that number, so question 205 repeats the answer for 108.

The owner saw a loop of plan, review, repair, and verification with no clear gain for a user. An independent review found the same. This repository was the product and also almost its only customer, so each nuisance here became a rule or a feature.

- **One full test run.** Changes 105 and 106 took 11 full runs. They also took 51 minutes from the last code commit until both could merge. The skill told each agent to put the full run into the last task, and the `rerun` job then ran it again. Now a Verify runs only the tests of its task. The full run comes once on the machine, after the archive, and once on GitHub. A push that holds only a plan needs `gate --strict` alone.
- **Shared files wait for a release.** `CHANGELOG.md`, `docs/metrics/`, and the numbers in `README.md` were the only files with a conflict. `docs/CONTRIBUTING.md` has the steps of a release.
- **A short archive.** `check --strict` stays, before and after. `docs/verification/` gets a file only for a measurement or a known limit.
- **One review.** It comes before the full run. Only a wrong result opens a task again. The pull request lists the rest.
- **The proposal stop is green.** `check --strict` and `gate` accept a change that has only its proposal. The pre-commit hook no longer starts the OpenSpec CLI, which refuses such a change.
- **The order of work.** Context without IDs comes before 0.9.0, because a repository with no IDs gets almost nothing today, and `adopt` rewrites its specs.
- **The product line stays.** The review asked for context first and several agents second. The owner did not decide on that yet, so step 9 asks.

These rules hold until 1.0:

1. The process stays as it is, unless a change cannot merge.
2. A new feature answers a problem of another project than this one.
3. When a task opens again a second time, the change loses scope. It gets no further patch.
4. A main feature of 1.0 leaves the plan when three changes of a consumer project do not use it.

## Amendment of change 109

Status: accepted on 2026-12-25. The owner approved it with the proposal of change 109, in question 206. The text above holds it.

- **Context leads.** The product line starts with context, and several agents come second. A new user can try context with one command and no setup. Several agents need a project that already works with spec-ctx.
- **Step 9 meets its condition.** With no `adopt`, `context` finds 706 of 706 labelled requirements in the three external projects. The third project got its result on 2026-12-26, after the merge of this change. The second condition of 0.9.0 is met. `docs/verification/109-context-without-ids.md` has the numbers.
- **The README promises what the last release does.** Today that is context with IDs. The release of 0.9.0 lets its quickstart start with `context`, with no `init` and no `adopt`, and lets it name several agents.
- **The figures of the README need no release.** They come from two public projects at a pinned commit. This replaces the rule of change 108 on the numbers in `README.md`.

## Amendment of change 111

Status: accepted on 2026-12-27. The owner approved it in question 208. The text above holds it.

- **The last condition of 0.9.0 is met.** On 2026-12-25 a consumer project built four changes. One change came first. The other three then ran at the same time, each with its own agent, branch, and pull request.
- **What the project reports.** The first start and the last merge are 92 minutes apart. The times of all agents add up to 147 minutes. No merge had a conflict, and nobody edited a `.ctx/` file by hand. We ran the 12 merges again, and none had a conflict. Git cannot confirm the part about hand edits.
- **That run does not test the lanes.** The project used release 0.8.0, which has no `lanes`. A lead agent gave out the work, and a one-time script compared the files.
- **So the trial comes after 0.9.0.** A consumer project gets spec-ctx from npm, and it needs the release first. Two agents then build two changes there with no lead. The result decides whether 1.0 introduces parallel agents.
- **`lanes` names the shared files.** A rehearsal used two real plans of that project, with one step for each task. Two agents needed 30 steps, the same as one agent. The second one waited for the whole first change, and nothing said so before the start. With the shared tasks in later groups, two agents need 22 steps.

## Amendment of change 113

Status: accepted on 2026-12-29. The owner approved it with the proposal of change 113, in question 210. The text above holds it. It meets the condition of 1.0 on `lint`, `stats`, and the score.

- **The commands are gone.** `lint tells`, `lint ste`, and `stats` leave the CLI, and so does the score in `lanes` and in the plan question.
- **The gate lints no markdown.** The owner chose this over a gate that keeps the lint. A config with `[gate] markdown` and an Action of an older tag still run, with one note.
- **The linters stay here.** They move to `scripts/lint/`, and the CI of this repository runs them (ADR-005).
- **No new file in `docs/metrics/`.** The old files stay as history. `body_recall` still comes from `scripts/recall.sh`.

## Amendment of change 114

Status: accepted on 2026-12-29. The owner approved it with the proposal of change 114, in question 210. `docs/compatibility.md` holds the promise. It meets the last item of the 1.0 condition when 1.0.0 ships.

- **The version is the package version.** No output gets a version field, because some commands print a list.
- **The promise covers the commands of the loop and the read commands.** `init`, `adopt`, `baseline`, and `build` stay out. We can add them later.
- **A new rule that fails `check` or `gate` waits for 2.0.** In 1.x it starts as a warning. A rule of upstream OpenSpec is the exception.
- **A new `action` of `next` needs a config key that is off by default.** An orchestrator stops on an action that it does not know.

Refs: ADR-003, ADR-006, ADR-007, ADR-010, ADR-011, ADR-014, ADR-015
