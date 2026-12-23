# ADR-017 Agents that learn alone

Status: accepted. Date: 2026-12-23. The owner accepted it in session on 2026-12-23. The lead drafted it at the owner's request. ADR-016 holds change 096 in its order of work. Job: Proof.

## Context

The owner wants agents that call the right skill and learn from experience with no command from a person.

- `next` picks each action, but no action says "run a review" or "learn". `CLAUDE.md` asks for two reviews at the plan stop, and the lead must remember them.
- The evidence of 17 changes holds 103 reopens. Without stale evidence, they have 45 different reasons. No step reads them.
- The product manager sorted the 45 by hand. 16 name no fault. 16 came once. 13 belong to four faults that came back. So a loop that acts on each reason makes noise, and a loop that acts on a returning fault has work.
- A Verify that runs no test of the cited requirement came back in change 094, after change 077. `task done` only warned. A text that an agent can skip did not stop the fault.
- In pstack by Lauren Tan, a person starts `/reflect` and `/correct`. `/correct` acts on a fault that came twice, and puts a check before a written rule. We take both ideas and remove the person who must start it.

## Decision

### 1. `next` names the skill

A model that must remember a skill forgets it. A file on disk does not.

- A project lists skills for two moments in `spec-ctx.toml`: `plan`, before the plan question, and `review`, after the last task and before the gate.
- `next` returns the action `skill` with one name at a time. The agent runs it, fixes what it finds, and closes it with `specctx ran <name> "<result>"`.
- That command writes one small file for the change. A skill runs once for each moment. They run again only after the owner rejects the plan or the archive. So the step always ends.
- A name is a skill, an agent type, or the path of a `SKILL.md`. A path reaches a skill that a model may not start by name, as in pstack.
- `init` writes the section with an example in comments. An empty list changes nothing. spec-ctx ships no such skill and starts no agent (ADR-003, ADR-016).

```toml
[skills]
plan = ["product-manager", "architect"]
review = ["architect"]
```

### 2. The project remembers each experience

- The engine already keeps three kinds: a reopen, an attempt cap, and a rejected plan or archive question.
- A correction from the user is the fourth, and no file holds it today. The `specctx-run` skill tells the agent to run `specctx learn note "<what was wrong>"` at once, at any step. It writes one file under `.ctx/lessons/`, so two branches never write one file.

### 3. One `learn` step for each change

- `next` returns `learn` after the review and before the gate, when the change has an experience that is not stale evidence. It comes once, and once more after each rejected archive question. It never comes after the owner approved the archive. A later note waits for the next change, so no lesson passes unseen.
- The engine prints the experiences of this change and the 40 newest older ones. The agent looks for a fault that came back, or that the user corrected.
- The agent closes the step with one of three answers:

| Answer | What happens |
| --- | --- |
| `specctx learn none "<why>"` | Nothing else. This is the normal answer. |
| `specctx learn test <file> "<fault>"` | The agent adds one new test file that fails on the fault. |
| `specctx learn propose "<fix>"` | The fix needs an edit of code, a skill, a check, or a rule. It becomes a change. |

- `learn test` runs the new file once and accepts it only when it passes. The agent must first see it fail on the fault.
- The gate must be newer than each record of a skill and of a lesson. So neither skips the gate.

### 4. A proposal starts its own change

- The archive question lists the lessons, one line each. The owner sees them in the answer that the owner gives anyway.
- After the approval, and with no active change, `next` returns `plan` with the proposal as its text. The agent writes the plan alone and stops at the plan stop.
- A request of the user comes first. After that, the oldest proposal goes first.
- A proposal ends when a change names it, in any worktree or branch of the clone, or when the owner drops it. So a rejected plan does not come back, and two agents do not plan one proposal.
- So skills, checks, and planning rules improve through the same loop as all other work, with a specification, a test, and evidence.

### 5. What the agent may do alone

- Alone: call the skills, note a correction, add one new test file, and write a plan for a proposal.
- Never alone: edit or remove a test, a Verify, a baseline, an attempt cap, a skill, a gate, or a stop. The agent that wants a green result must not own the check.
- `learn test` accepts only a new file that matches `[scan] tests`. Any other file makes it exit 1.
- With `[loop] archive = "auto"` nobody reads the archive question. Then `learn` accepts `none` and `propose` only, and a proposal waits for the owner.
- With `[loop] commit = "off"` these steps commit nothing (ADR-012).

## What the user does

The user says "run", as today, and corrects the agent in plain words. There is no new command for the user. The archive question gets lines such as `learned: propose "task done refuses a Verify with no cited test" (077, 094)`.

## Options

| Option | Result |
| --- | --- |
| Hooks of one agent tool start the skills | Rejected. It works in one tool only, and a hook does not know the state of the change. |
| Skill descriptions alone, so the model picks | Rejected as the only way. It stays for the first "run". |
| Lessons as text in each bundle (ADR-013) | Still rejected. It costs context in every task, and an agent can skip it. |
| A ladder of four fixes that the engine counts by the name of the fault | Rejected in review. Most of the real reasons would be noise, and a new name starts the count again. |
| A planning rule that the agent adds alone | Rejected. A builder never reads these rules, and nothing fails when an agent skips one. |
| The agent edits its own skills and gates alone | Rejected. See decision 5. |

## Limits

- The engine proves that the step ran and which file it wrote. It cannot prove that a review was good or that a lesson is wise.
- The agent must notice a correction to note it. No file shows a correction that the agent missed.
- We expect few lessons. In the history of this repository, one or two would be new and useful.

## Order of work

- Change 095 keeps the lanes, and keeps the refusal of `task done` for a Verify that misses its requirement. A `learn propose` would have led to this fix.
- Change 096 builds this record. It starts after 095, because both edit `src/loop/next.ts`.
- Stop rule: look at the first five changes after 096. If no `test` or `propose` came out of them, remove the `learn` action and keep `skill`.

## Measures

| Measure | Today | Target |
| --- | --- | --- |
| Reviews that depend on the memory of the lead | 2 for each change | 0 |
| Corrections of the user that a later session can read | 0 | All that the agent noted |
| Faults that return after a `test` or an archived proposal | No data | 0 in five changes |
| New commands that the user must learn | 0 | 0 |

## Amendment of change 096

Status: accepted on 2026-12-23. The owner approved it with the plan of change 096, in question 185.

- `specctx learn test <file> "<fault>"` also takes `--run "<command>"`. The engine does not know the test runner of a project, and the command must name the file.
- A change names a proposal with its folder name, which ends with the key of the proposal.
- A plan that the owner does not want at all ends with `specctx learn drop <key> "<why>"`. The agent runs it after the owner says so in plain words.

Refs: ADR-003, ADR-006, ADR-012, ADR-013, ADR-016
