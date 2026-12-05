# Proposal

## Why

ADR-007 item 6 asks for recall on repos that the owner did not shape. ADR-014 makes one public OpenSpec repo that the owner does not own the first 1.0 condition. ADR-014 order of work item 5 asks for 20 labelled tasks on 2 or 3 such repos. Its numbers shifted by one. Its 084 is this change 085, and its 085 `context` first touch is now 086. This plan reads the 20 as 20 for each repo, so 60 in all. Per repo by kind numbers need that many. Labels come from the task text and the delta, never from tags added by hand.

Today the only external number is the fixture of change 054. The owner wrote its specs and tags. No recall figure exists for a stranger's repo.

The planning probe ran `specctx adopt` on `renzrollon/interlock` at `970e55c`. The task `close-acp-model-routing/1.1` is an archived task. `context` printed 2 entries in 903 characters. It named the file `lib/host/acp.mjs` and no requirement. Archived deltas hold no ID, so nothing links the task to a spec. The benchmark must report this, not hide it.

## What changes

- A label rule in `scripts/recall-labels.mjs`. A label is a requirement named by the task text or the delta, or a file named by the task text. The rule reads no tag, evidence, index path, or commit.
- `scripts/recall-external.mjs`. It generates a label file from a seed, checks that a regenerated file is byte equal, and prepares a clone with the scan globs and `adopt`.
- A new `candidates` value for `scripts/recall.mjs`, `archived-text`. It needs no git history.
- `scripts/recall-external.sh`. It clones each pinned repo into a temp dir, prepares it, checks the labels, and runs the benchmark. It is the only part that uses the network.
- Three frozen label files in `bench/recall/`, 20 tasks each, on three MIT repos pinned by commit. The two existing label files and their results stay as they are.
- A report with the median labels per task and the gap to the 0.9 external target. It says that the sample holds archived tasks only. The files are `docs/metrics/recall-external-<date>.md` and `.json`, with `docs/verification/085.md`.
- Spec: REQ-STAT-011 to REQ-STAT-015 in `metrics`.

## Layer and benefit

- Layer 1, retrieval. The change measures retrieval and does not change it.
- Benefit: a recall number on repos that the owner did not shape, the ADR-014 condition for 1.0. It also gives change 086 (`context` first touch) a baseline to beat.

## Out of scope

- Any change to `context`, `adopt`, the index, or `init`. A finding goes to a later change.
- A CI job. The clones need the network, so the run stays manual like 054.
- Precision, a claim that a target is met, and a version bump.
