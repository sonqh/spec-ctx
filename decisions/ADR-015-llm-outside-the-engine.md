# ADR-015 An LLM in CI, outside the engine

Status: proposed. Date: 2026-12-07. The owner decides at the plan stop of change 086.

## Context

ADR-003 bans an LLM call in the engine. The reason is trust: an agent must trust the answer of a `specctx` command without a second check.

Change 084 added a weekly check against upstream OpenSpec. A failure opens an `upstream-drift` issue. The fix still needs a person. A coding agent can draft the fix, but only in a place where its output gets checked before anyone trusts it.

## Decision

- No `specctx` command calls an LLM. ADR-003 stays as it is.
- A CI workflow may run a coding agent when three conditions hold. A deterministic job prepares its input. A deterministic job checks its output. A person approves the result.
- The agent job holds no write token and no secret other than the model credential.
- A repo variable turns the workflow off. It is off by default.
- Each run records its harness, model, turns, cost, and outcome.
- An eval set measures the agent before the owner turns it on, and after each change of model, prompt, or harness.

## Why

- The engine stays deterministic. The agent sits behind the same Verify and gate rules that bind every other contributor.
- A drift fix is repetitive work with a clear test: the compare scripts pass again.
- A patch that the guard or the gate rejects costs one comment. A patch that passes costs one review.

## Consequences

- The repository holds a model credential as a secret.
- An agent can find a fix that passes the gate and is still wrong. The draft pull request and the owner review are the defense.
- The eval set needs upkeep when the goldens change.

Refs: ADR-003, ADR-006, ADR-014, REQ-GOV-025
