## Why

The weekly `upstream.yml` workflow of change 084 finds a grammar drift and opens one `upstream-drift` issue. Then a person must reproduce the drift, find the cause, write a fix, and run the gate. The ADR-014 signal is "upstream drift issues closed within 7 days". Nothing works on the issue until the owner has time.

## What Changes

- Add ADR-015 as a proposal. It allows an LLM in a CI job outside the engine. It keeps ADR-003 for every `specctx` command.
- Add `.github/workflows/drift-fix.yml`. It starts when `upstream` fails, or on demand with a version. It is off until the repo variable `DRIFT_FIX_ENABLED` is `true`.
- A `reproduce` job runs the compare scripts again and saves their output. No LLM.
- An `agent` job runs a headless coding agent on that output with `contents: read` only. It holds no write token. It returns a patch and a run record, or a diagnosis.
- A `propose` job with no LLM applies the patch on a new branch. A guard rejects a patch that edits goldens, workflows, ADRs, or the package version. The job runs the gate. It opens a draft pull request only when the gate passes. Otherwise it comments the diagnosis on the drift issue.
- Each agent run writes a run record: version, harness, model, turns, cost in USD, duration, and outcome.
- Add `bench/drift/`, an eval set from the stored goldens, and `scripts/drift-eval.mjs`. It runs on demand only.

## Layer and benefit

Governance, ADR-014 order item 4. It keeps layer 1 IDs valid when upstream changes. Benefit: a drift issue gets a draft fix or a diagnosis within one hour of the weekly run. Measures: time from issue to pull request, eval pass rate, rejected patch rate, and cost per run.

## Owner decisions

- Accept ADR-015, the first LLM call in this repository, outside the engine.
- The secret and its spend: an API key or a subscription token. The cap per run is 30 turns and 30 minutes. One run per upstream version.
- The harness for the first trial. The design lets a second harness run the same eval set.

## Out of scope

- An LLM call in any `specctx` command. ADR-003 stays.
- An automatic merge. Every pull request stays a draft for the owner.
- A change to `upstream.yml`, `ci.yml`, or `ci:local`.
- A release or a version bump.
