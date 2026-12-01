## Why

The README says things that are no longer true. The Status section says the schema bundle sits in the community table of OpenSpec#2157. It does not. OpenSpec lists spec-ctx on its community page. The entry reads "CLI that assigns stable IDs to requirements and scenarios and gives agents the relevant specs for each task." The page says that OpenSpec does not endorse the listed projects. The headline says "No OpenSpec CLI required", and the loop leads the page while retrieval comes late. `npx -y spec-ctx` installs 0.6.0, but the README describes 0.7. No page says how to undo `adopt`. ADR-014 (proposed) and `docs/dogfood/openspec-companion.md` give the evidence. This change is order item 1 of ADR-014 and blocks 0.7.0.

## What Changes

- Rewrite `README.md` with the `ste-humanize` skill. Retrieval leads: IDs through `adopt`, then `context`, `query`, `related`, and `bundle`. The loop skill `specctx-run` follows as an option.
- Add `## Limits`. Say that spec-ctx works with or without the OpenSpec CLI. Say it is an independent project that OpenSpec lists under Community projects and does not endorse. Link the community page.
- Add one line in the README, with no requirement: until 0.7.0 ships, `npx -y spec-ctx` installs 0.6.0. That version needs the OpenSpec CLI for `gate` and has no `new change` or `archive`. The retrieval path works on both. The release removes the line.
- Add how to undo `adopt` to the own-repo section. The try-it block shows retrieval only.
- MODIFIED: REQ-GOV-006 (order, `## Limits`), REQ-GOV-012 (retrieval only), REQ-GOV-014 (order, undo of `adopt`). ADDED: REQ-GOV-016 and REQ-GOV-017.
- Change the README tests that pin the old order. No code in `src/` changes. No golden changes: the lint goldens read a frozen corpus copy.

## Layer and benefit

Layer 2 documentation that steers a user to layer 1 (ADR-014 item 080, ADR-007). It changes no engine code.

Measures:

- The first screen of the README names retrieval and holds no loop command.
- A reader runs the first example from the top and needs nothing below it. The try-it test runs it and exits 0.
- The README passes `lint tells` and `lint ste` with 0 findings.
- Every README test passes.

## Out of scope

- Engine code, `package.json` version, and the release of 0.7.0.
- Change 081 and the compatibility contract of ADR-014.
- The demo clips, the metrics, and `docs/reference.md`.
