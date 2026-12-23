# ADR-013 Learn from evidence in the project

Status: rejected by ADR-016 on 2026-12-23. Date: 2026-11-24. The owner decides at the review of PR #41. This record depends on the acceptance of ADR-011.

## Context

The execution loop records a failed Verify and retries the task. A later session can read the result. It has no shared record of the lesson from the failure.

ADR-011 gives bugs and feedback their own IDs and files. It adds amendment edges and pinned invariants. These records give a coding agent a place to store lessons from its work.

Hermes Agent uses memory and skills to reuse experience. We will use the same idea at the project level. The agent that proposes a lesson can differ from the agent that uses it.

## Decision

We will test a learning loop on the reference fork of ADR-011 after the native record model works.

- Layer 1 will retrieve approved lessons by ID edges within the context budget.
- Layer 2 will ask the coding agent to propose a lesson from evidence when a task ends or a change reaches review.
- The engine will check references and record state. The coding agent will write the lesson. The owner or a delegated reviewer will approve it.
- Each lesson will use the native record model. It will have one definition site and one file.
- An amendment will replace a lesson when its advice changes. A change to a cited source will mark the lesson for review.
- Learning will be off by default during the trial. A project can turn it off without losing its records.
- The engine will keep the current Verify, plan stop, archive stop, and baseline rules. A lesson will have no authority to change them.

The [learning design](../docs/learning-design.md) defines the proposed behavior and the trial. The trial does not add a condition for 1.0.

## Options

We use three criteria: the cost to maintain the engine, the source of each lesson, and the effect on retrieval.

| Option | Maintenance | Source and retrieval |
| --- | --- | --- |
| Keep the current loop | No new code | Agents must find old failures again |
| Add free text memory to the skill | A second store and a new lookup path | A lesson may lose its link to the source |
| Use native records | Extend the ID graph and record checks | Each lesson has a source and shares the context budget |

We choose native records. The cost of the trial is TBD (owner, before the 0.9 plan). We will stop the trial if the extra context displaces required spec text or the results show no gain.

## Order of work

- 0.7: no learning work. Finish the native life cycle.
- 0.8: keep the record model and query log in ADR-011. Test whether they can represent lesson sources without a new store.
- 0.9: collect a baseline on the reference fork before the learning trial. Test lesson retrieval and review on separate tasks.
- 1.0: keep the contract in ADR-011. Learning stays experimental.
- After 1.0: consider changes to skill text and retrieval rules if the trial shows a gain.

## Consequences

A team must review lessons and retire those that no longer apply. The engine can check a source hash. It cannot prove that the advice in a lesson is correct.

The engine will add no LLM call, daemon, server, embedding model, or runtime dependency. The owner must approve any later change to this boundary.

Refs: ADR-003, ADR-004, ADR-006, ADR-007, ADR-010, ADR-011
