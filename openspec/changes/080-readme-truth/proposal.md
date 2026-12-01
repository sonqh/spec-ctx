## Why

The README reads as technical documentation. It starts with stable IDs and the loop, and a reader must understand how spec-ctx works before they see why they need it. It has 285 lines and some false claims. The Status section puts the schema bundle in the community table of OpenSpec#2157. It is not there. `npx -y spec-ctx` installs 0.6.0, but the README describes 0.7. No page says how to undo `adopt`. ADR-014 and the owner brief of 2026-12-01 set the fix. This change is order item 1 of ADR-014 and blocks 0.7.0.

## What Changes

- Rewrite `README.md` as a benefit-first introduction of at most 140 lines. It leads with four outcomes. The agent gets the context of one task. Each requirement links to its code and tests. A task closes only after its Verify command passes, and `check --strict` flags evidence that went stale. A new session resumes. Stable IDs are the means.
- Say what spec-ctx complements. Say "Listed in the OpenSpec Community", never endorsement. Say it works with or without the OpenSpec CLI.
- Show the numbers of `docs/metrics/` in plain words, with their limits.
- Say what works on 0.6.0 and what needs 0.7. Say what a passing Verify proves. Name the files that `init --all` and `adopt` write, and how to undo `adopt`.
- Move the long try-it block to `docs/getting-started.md`, and the Mermaid graph, the loop skill detail, the Action security boundary, and the journal detail to `docs/reference.md`. Keep the six clips as one story.
- MODIFIED: REQ-GOV-006, REQ-GOV-012, REQ-GOV-013, REQ-GOV-014, REQ-DIST-012. ADDED: REQ-GOV-016, REQ-GOV-017, REQ-GOV-019.
- No code in `src/` changes. No version bump. No golden changes: the lint goldens read a frozen corpus copy.

## Layer and benefit

Layer 2 documentation that steers a user to layer 1 (ADR-014 item 080, ADR-007). It changes no engine code.

Measures:

- The README has at most 140 lines, down from 285.
- The lines before the first section name the context of one task and the proof that it is done.
- Every README command runs on a temp OpenSpec 2.2.0 project, with `spec-ctx@0.6.0` and with the local build.
- README and moved docs pass `lint tells` and `lint ste` with 0 findings. Every README test passes.

## Out of scope

- Engine code, the `package.json` version, and the release of 0.7.0.
- Change 081 and the compatibility contract.
- The demo clips.
