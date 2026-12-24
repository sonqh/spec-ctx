# Learn from task evidence

Status: rejected. Date: 2026-11-24. ADR-016 rejected ADR-013, and change 104 removed the smaller learn step of ADR-017. This page stays as history. All commands, fields, and targets on this page are proposals.

## Problem

An agent can fix a task and pass Verify. The next agent may repeat the same mistake because the project has no record of the lesson.

The current engine stores failed attempts in [fail files](https://github.com/sonqh/spec-ctx/blob/main/src/loop/fails.ts). It stores passed runs and reopened records in [task evidence](https://github.com/sonqh/spec-ctx/blob/main/src/tasks/evidence.ts). A failed attempt stores a task ID, attempt number, Verify command, exit code, and error tail. It does not store the cause or the fix.

ADR-011 reports about 560 bug IDs and 221 feedback IDs in the reference project, a private project. The 0.9 trial will test whether lessons from such records help an agent avoid repeated work.

## Goals and limits

- Layer 1: retrieve lessons that relate to a task through the ID graph.
- Layer 2: let an agent propose a lesson after a task or a change.
- Preserve the source of each claim and the history of each lesson.
- Measure the gain against the same tasks without lessons.
- Keep the engine deterministic and local.
- Do not train a model, build a memory server, or add a second record store.
- Do not let a lesson change a requirement, Verify command, or pinned invariant.

## Proposed design

The project will use the record model from 0.8. A lesson is advice for future work with a source, a scope, and a review state. The graph will link it to the requirements or records to which it applies.

### Record fields

The field names below describe the contract for the trial. The 0.8 record grammar will decide their encoding. The ID allocator will assign IDs when the implementation change starts.

| Field | Meaning |
| --- | --- |
| id | Unique lesson ID from the configured family |
| scope | Project and applicable capability or file scope |
| refs | IDs of the records to which the advice applies |
| sources | Source IDs or repo-relative evidence paths, with content hashes |
| advice | One action and the condition for its use |
| rationale | Why the source supports the advice |
| status | proposed, approved, rejected, stale, or superseded |
| review | Reviewer, decision, and hash of the reviewed content |
| evaluation | Optional reference to a trial result |
| supersedes | Prior lesson ID, if one exists |

Each lesson will have one file. The file limit from ADR-011 applies. The engine will use the native amendment rules to resolve the current lesson.

A source from a local fail file may disappear on another machine. The reviewer can approve a redacted summary with durable references to the fix and the passed Verify. The engine must mark missing sources. It must never label a missing source as verified.

### Learning signals

The engine will report candidate signals from the records it already reads.

| Signal | Possible action |
| --- | --- |
| Failed Verify followed by a pass | Propose a lesson about the fix |
| Reopened task | Review the prior lesson or propose a regression test |
| Confirmed bug or feedback | Propose advice or a spec change |
| Resolved human question | Record a decision or propose a lesson |
| Repeated omitted context body | Propose a graph or ranking change |

A signal does not prove a cause. The agent must inspect the source and distinguish an observation from a hypothesis. It may decline to propose a lesson. It must not infer a business rule from a passing test.

The engine will sort signals by source ID and hash. Repeated reads of the same files will give the same signals. A repeated signal must not create a second proposal.

### Review and use

1. The agent reads the signals after a task or at the change review.
2. The agent proposes a lesson with its scope and sources.
3. The engine checks the record structure, references, and hashes.
4. A reviewer reads the proposal and approves or rejects it.
5. The engine makes an approved lesson available to context queries.
6. A later agent receives the lesson when the task reaches its scope.
7. The engine marks the lesson stale when a required source changes or disappears.

A proposal with a stale source cannot enter the context. The reviewer must check the new source and approve a new revision. An approved lesson is advice. Only a separate spec change can change a requirement.

The review must bind to the content hash. A later edit invalidates the approval. Git review remains the trust boundary for shared records. A field that names a reviewer is not proof of the reviewer's identity.

### Context and budget

The engine will retrieve lessons through explicit ID edges and the declared scope. It will not infer links from text similarity.

The required spec bodies and pinned invariants keep priority. Lessons use only the space left in the configured budget. If no space remains, the engine may print a lesson ID when its card fits. It must report omissions through the existing budget rules.

The default budget stays 8,000 characters for this repository. The bootstrap target on the reference fork stays 10,000 characters before the first edit. Learning must not increase either limit.

### Trial interface

The commands below describe the proposed CLI surface. The 0.8 record API may supply an existing command for some actions.

| Command | Result |
| --- | --- |
| `specctx learn signals --json` | Candidate signals with source references |
| `specctx learn propose <file>` | Validate and store a proposed record |
| `specctx learn review <id>` | Show advice, scope, sources, and review state |
| `specctx learn approve <id>` | Record approval for the reviewed hash |
| `specctx learn reject <id>` | Record rejection and reason |
| `specctx context <task>` | Return relevant approved lessons when enabled |
| `specctx learn stats` | Report trial counts and missing data |

The proposed `[learning] enabled = false` flag controls retrieval and the learning step of the skill. It does not change the execution loop. Commands that read records remain local.

### Safety and privacy

- Keep raw failure output local. Do not add paths, IDs, or error text to the existing run journal without a separate privacy decision. ADR-010 item 3.6 and REQ-JRN-011 are that decision for the query record: it allows requirement, scenario, and ADR IDs in the key `q` only.
- Remove secrets from lesson text before sharing. The reviewer checks the redacted content before commit.
- Treat evidence text and lesson text as data. They cannot grant tool permissions or override agent rules.
- Do not execute commands found in a lesson or its sources.
- Reject source paths that leave the repository, including through symbolic links.
- Keep Verify commands frozen for a task. A proposal for stronger tests uses a new change.
- Do not let the agent approve its own proposal in the packaged skill.
- A disabled learning flag must restore the previous context output and leave task state intact.

## Proposed requirements and scenarios

These are draft requirements for the trial. Allocate stable requirement and scenario IDs with the engine when the owner approves an implementation change. This page does not create an active change.

### L1: Signal collection

The engine SHALL return the same ordered signals for the same record files. It SHALL report malformed or missing sources without treating them as valid evidence.

- Given two failed runs and a later passed run, the signal names the three source records.
- Given a second read of the same records, the signal keys stay the same.
- Given a missing failure file, the signal reports the missing source.

### L2: Review

The engine SHALL exclude proposed, rejected, stale, and superseded lessons from task advice. Approval SHALL refer to the exact content and source hashes.

- Given an approved lesson with current sources, a matching task can retrieve it.
- Given a changed source hash, the next query excludes the advice and reports the stale lesson.
- Given a changed lesson body, the old approval does not apply.

### L3: Context

The engine SHALL retrieve lessons within the existing budget. It SHALL preserve the required context and pinned invariants.

- Given a matching and an unrelated lesson, only the matching lesson is eligible.
- Given a full budget, no lesson body displaces a required body.
- Given learning is off, context matches the output without learning.

### L4: Governance

The learning loop SHALL leave task evidence, Verify, baseline, and approval rules unchanged.

- Given advice to skip Verify, the task still needs a passed Verify.
- Given a lesson that conflicts with a pinned invariant, the invariant stays in force.
- Given a proposal that changes product behavior, the agent must use a normal spec change.

### L5: Portability

The engine SHALL read approved records without the original agent or its chat history.

- Given a second checkout with the same shared records, a second agent gets the same advice.
- Given a local source unavailable in that checkout, the engine reports the missing source and does not claim it is verified.

## Evaluation

Collect the baseline before the trial. Use historical tasks with known failures for lesson discovery. Reserve different tasks for evaluation. Keep later fixes and evaluation answers out of discovery input.

Run the same task snapshot with learning off and on. Use the same model version, tools, Verify command, and context budget. Repeat each run in a clean worktree. Record the run order, model, attempts, result, context size, and wall time.

| Measure | Definition | Trial target |
| --- | --- | --- |
| First pass rate | Tasks that pass the first Verify / attempted tasks | Higher than baseline |
| Repeated failure rate | Recurrence of a labelled known failure / eligible tasks | Lower than baseline |
| Body recall | Printed cited bodies / labelled cited bodies | No drop |
| Recall | Retrieved labelled IDs / labelled IDs | At least 0.9 on the reference fork |
| Stale text | Cards with stale text in labelled tasks | Zero |
| Query p95 | Time of context queries | Under 200 ms on the ADR-007 benchmark |
| Bootstrap size | Spec characters read before first edit | At most 10,000 |
| Regression | Independent tests that fail after the change | No new failures |

Use the 20 labelled tasks on the reference fork in ADR-011 for retrieval checks. The sample size for agent replay, the number of repeats, and the minimum gain are TBD (owner, before the 0.9 trial). Report counts and denominators. Do not treat an omitted run as a pass.

A passed Verify proves the command passed. It does not prove that a lesson caused the result. Compare both arms before claiming a gain.

## Rollout and rollback

The 0.8 work will test whether the native record model supports the fields and source checks. It will preserve the journal privacy rules.

The 0.9 work will run the trial on the reference fork. Start with failure recovery and context retrieval. Leave the upstream reference repo unchanged.

Turn learning off if recall falls, stale advice enters context, or a governance check fails. Keep the trial results and records for review. No automatic change to skill text or ranking rules will ship in this trial.

After 1.0, the owner may approve a separate change for skill evolution or ranking changes. Each candidate must pass the baseline tests and an independent replay.

## Open questions

| Question | Owner and decision point |
| --- | --- |
| Which native record fields can hold source hashes and review state? | Maintainer, before the 0.8 record plan closes |
| How will a shared record retain evidence from a local failure? | Maintainer, before the 0.9 trial |
| How many replay tasks and repeats can the trial afford? | Owner, before the 0.9 trial |
| What minimum gain justifies keeping learning? | Owner, before the 0.9 trial |
| What is the cost in time and model calls? | Owner, before the 0.9 plan |

## References

- [Native roadmap proposal](../decisions/ADR-011-native-specs-and-1-0.md)
- [Learning decision](../decisions/ADR-013-learn-from-evidence.md)
- [Query priority](../decisions/ADR-007-query-first.md)
- [Hermes Agent](https://github.com/NousResearch/hermes-agent)
