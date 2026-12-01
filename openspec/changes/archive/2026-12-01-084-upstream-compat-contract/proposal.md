## Why

ADR-014 makes OpenSpec the authority on the grammar. It names seven contract items, C1 to C7, and a weekly test against upstream. Today nothing checks them. Upstream changed its grammar 6 times in 24 days. The four recorder scripts only record the pinned 2.2.0. A drift in a newer release goes unseen until a user hits it.

The README and the docs also give no page for a repo that uses both CLIs. The skills spec still says that planning "needs no OpenSpec CLI". Change 082 left that wording for this change.

## What Changes

- Add requirements for C1 to C7. Each says which test enforces it now and which check runs in the weekly workflow.
- Give the four recorders a `--compare --version <v>` mode. It runs upstream at that version, diffs against the stored goldens, and writes nothing. `--record` stays as it is.
- Add `scripts/upstream-check.mjs`. It runs `adopt` and `archive` on fixture repos in a temp dir and validates the trees with upstream `--strict`. It checks `new change` with `status --change` in its own repo, and validates a change folder filled from the four `init` templates.
- Add `scripts/upstream-keys.json`, the keys that upstream defines for `config.yaml` and `.openspec.yaml`, with a test.
- Add `.github/workflows/upstream.yml`. It runs each week and on demand, for the floor 2.2.0 and npm `latest`. It is no required check and it stays out of `ci.yml` and `ci:local`. A failure opens or updates one `upstream-drift` issue in this repository.
- Add `docs/upstream.md` for a repo that uses both CLIs, with the table of C1 to C7. Link it from the reference and the README.
- Modify REQ-GOV-015 so it names the new script and workflow as exceptions. Modify REQ-SKL-008 to drop the "needs no OpenSpec CLI" wording.

## Layer and benefit

Governance (ADR-007: tasks, Verify, check, gate and the Action keep the links true), ADR-014 order item 4. It serves layer 1 by keeping the IDs and bundles valid in a repo that OpenSpec also reads. Benefit: a grammar drift in upstream shows within 7 days as one issue, not as a user bug. The measure is the ADR-014 signal "upstream drift issues closed within 7 days". The default CI path starts no OpenSpec process.

## Owner decisions

- Actions time: about 40 minutes a month (an ADR-014 estimate) and about 130 `npx` calls for each version.
- Permission: the `report` job alone holds `issues: write`. It runs `actions/github-script@v7` and acts only on this repository.

## Out of scope

- A port of any upstream rule. A drift issue starts that work in a later change.
- A change to the native validate, archive, or `new change`.
- A new runtime dependency, a daemon, or an LLM call.
- A required check, a release, or a version bump.
- The external repo of ADR-014 item 5.
