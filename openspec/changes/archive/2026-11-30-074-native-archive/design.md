# Design

## Context

- The reference is `@fission-ai/openspec@2.2.0`. Its archive lives in `core/archive.js` (the command) and `core/specs-apply.js` (`findSpecUpdates`, `buildUpdatedSpec`, `buildSpecSkeleton`, `extractPurposeSection`, `writeUpdatedSpec`).
- OpenSpec validates the change, then builds every rebuilt spec in memory, then writes. It moves the folder last. It checks the proposal only as a non-blocking warning.
- Change 073 ported the delta reader into `src/validate/` (`delta.ts`, `blocks.ts`, `change.ts`). This change reuses it. A second delta parser is a bug.
- This repo has 71 archived folders. Git holds the main specs before and after most of them. `tests/fixtures/` is in `[scan] ignore`, so fixture IDs stay out of the index.
- `next` builds the archive command in `src/loop/next.ts` as `${openspec} archive <c> -y`. `status` prints the same string.

## Decisions

- D1 Goldens first, from two sources. `scripts/record-archive-goldens.mjs --record` copies each fixture repo under `tests/fixtures/archive/<case>/` to a temp dir. It runs `npx -y @fission-ai/openspec@2.2.0 archive <change> -y` there and saves `expected.json`. It holds the exit code and the first error line. It holds the archive folder name with the date replaced by `DATE`. It holds the bytes of every spec file that changed. The proposal cases keep the `Proposal warnings` lines of that output, because `validate <change>` in 2.2.0 does not read `proposal.md`. `--list` prints the cases. It exits 1 when a pre-check of REQ-CLI-015 or a proposal rule has no failing or no passing case. Only a human runs `--record`. Tests never start OpenSpec. Refs: ADR-011, REQ-CLI-016
- D2 The replay is the parity oracle. `scripts/record-replay-goldens.mjs --record` reads git. For each folder under `openspec/changes/archive/`, it finds the commit that added the folder. It keeps the change when that commit touched no main spec outside the deltas of the change. Then the diff belongs to this one archive. For each such capability it saves `before/<cap>/spec.md` from the parent commit (absent for a new capability), `delta/<cap>/spec.md` from the archive folder, and `after/<cap>/spec.md` from the commit. `meta.json` holds the change, the commit, and the verdict of the selection. The search for the commit uses `git log --no-renames --diff-filter=A`, because git reports the archive move as a rename. Changes that share one archive commit cannot replay alone. All REMOVED and RENAMED changes are of this kind, because the first commit holds 32 archives. For each capability that such a change touches, `--record` saves a chain as `chain-<cap>/`: `before.md` when the parent has the spec, `step-<n>.md` for each delta in folder order, and `after.md`. The test and `--oracle` apply the steps in order. `--list` exits 1 below 20 single changes or when no MODIFIED, REMOVED, RENAMED, or new capability case exists. It fails on size only when the smallest 30 cases still pass 4 MB. Refs: ADR-011, REQ-CLI-016
- D3 No git at test time. The replay test reads the saved files, so it is a unit test (`tests/archive/replay.test.ts`) and `ci:local` gets no new step. A shallow clone cannot record, and a clone with no history still passes. The script has no `--check` mode. Refs: REQ-CLI-016
- D4 The replay explains every difference and hides none. Older changes came from OpenSpec releases before 2.2.0. So git bytes can differ from 2.2.0 bytes, for example in the blank line rules and the Purpose carry-over. `record-replay-goldens.mjs --oracle` runs the pinned 2.2.0 on each replay input. It saves `known-diffs.json` for every case where git differs from 2.2.0. An entry holds the change, the capability, a reason, and the sha256 of the 2.2.0 result. `--oracle` writes each entry with an empty reason. A human fills the reason from the git and 2.2.0 diff. Task 1.1 owns the file. For an unlisted case the test asserts native equals git. For a listed case native must equal the 2.2.0 hash, and git bytes do not pass. An empty reason fails the test. A native result that differs is a bug of `src/archive/merge.ts`. If the listed cases pass half of the replay set, the change goes to the owner. Refs: REQ-CLI-016
- D5 Port scope. Ported from `buildUpdatedSpec` and `archive.js`:
  - discovery of `specs/<cap>/spec.md` at any depth, and the same path under `openspec/specs/`
  - the pre-checks of D7 and the order RENAMED, REMOVED, MODIFIED, ADDED by normalized name
  - the already-synced no-ops: a REMOVED name that is gone (a warning), a RENAMED whose target exists, an identical ADDED or MODIFIED block
  - the near-miss refusals that fold case and spacing
  - the position rules: a renamed block keeps its place, an added block goes last
  - the skeleton of a new capability with the delta Purpose, and the placeholder Purpose when the Purpose is absent or unreadable
  - `skip_specs` in `.openspec.yaml`, the incomplete task count, `YYYY-MM-DD-` prefix handling, and the line ending of an existing spec
  - one `+`, `~`, `-`, `→` count line per spec, as OpenSpec prints

  Not ported:
  - `retire_capabilities` and the removal of an emptied spec
  - `--no-validate` and `--skip-specs`
  - the `--json` shape of OpenSpec. The native `--json` has its own object, see SCN-CLI-013-4
  - the interactive choice of a change and the confirm prompt
  - the claim file and its lock
  - the write through a symlinked `spec.md`. The temp file and rename replace the link with a regular file
  - the guards for symbolic links, namespace folders, containment, and fingerprints
  - the copy-then-remove fallback of the move
  - the `x-` key warning of the metadata, and schemas other than `spec-driven`

  `-y` is the one flag. Without it an open task refuses, because no prompt exists. Refs: ADR-011, REQ-CLI-014
- D6 Reuse. `src/validate/delta.ts` gains one export, `readDelta`, built from the private `splitTop`, `blocksOf`, `removedNames`, and `renamedPairs`. It returns the ADDED and MODIFIED blocks, the REMOVED names, the RENAMED pairs, and the unpaired lines. `mainBlocks` and `scenarioDiff` become exports. `src/archive/merge.ts` splits a main spec into before, header, blocks, and after with `readBlocks` and `fenceMask`. `validateChange` of `src/validate/change.ts` is the pre-check that decides whether the change may archive. `extractPurpose` and the skeleton come from `src/check/purpose.ts` and a new function in `merge.ts`. Refs: ADR-011, REQ-CLI-014
- D7 Pre-checks, in this order. Each failure is `archive: <message>` on stderr and exit 1:
  1. the change folder exists and is not `archive`
  2. `validateChange` and `validateDelta` ERRORs (this holds the unpaired RENAMED, duplicates, cross-section conflicts, no delta, the `skip_specs` conflict, scenario loss)
  3. a target main spec that is structurally malformed. Only the structure check applies, as `specs-apply.js` line 300 does. `src/validate/spec.ts` exports `structureIssues`. The refusal reads `<cap>: target spec is structurally invalid` and lists the issues
  4. a delta for a capability with no main spec that holds MODIFIED or RENAMED
  5. the merge itself (`buildUpdatedSpec` errors such as `source not found`, `target already exists`, `already exists`), then `validateMainSpec` on each rebuilt spec. An ERROR refuses. This covers a change that removes the last requirement. `retire_capabilities` is not ported, so OpenSpec 2.2.0 refuses it too
  6. the archive folder exists
  7. open tasks, unless `-y`

  A change with no delta and no `skip_specs` refuses here. OpenSpec 2.2.0 archives it with a warning. This is a deliberate deviation, recorded in `tests/fixtures/archive/rules.json`.

  Step 2 runs the rules that 073 wrote, so no message exists twice. The merge keeps the OpenSpec messages for the cases that the validator cannot see. Refs: REQ-CLI-015
- D8 All-or-nothing. `src/archive/plan.ts` reads and computes in memory and writes nothing. `src/archive/apply.ts` takes the plan and an `ops` object (`write`, `rename`, `remove`). It writes each spec to `<name>.archive-tmp` in its own folder, renames the temp files over the targets, then renames the change folder. It keeps the old bytes of each target and records each folder it creates, a new `openspec/specs/<cap>/` or a new `openspec/changes/archive/`. Any failure restores the old bytes, removes the new files, removes the recorded folders in reverse order, moves the folder back, and rethrows. The test injects a failing `rename`. Refs: REQ-CLI-015
- D9 The proposal rules are a warning, as OpenSpec does. `archive.js` marks the proposal pass "informative only (do not block archive)". The handoff of 073 called them a pre-check. `src/validate/proposal.ts` returns the issues of the rules. `archive` prints each as `warning: proposal.md: <message>` on stderr and goes on. `check` does not run it, so a repo with an old short Why shows no new finding. The goldens are the `Proposal warnings` lines in the `expected.json` of the proposal cases. If the owner wants a refusal, it is a one line change in `plan.ts` and a changed scenario. Refs: REQ-CHK-019
- D10 The date. The archive folder takes the local date, as `formatLocalDate` does in OpenSpec. A name with a `YYYY-MM-DD-` prefix keeps it. A test compares with the same function, so no env var changes the date. Refs: REQ-CLI-013
- D11 The loop. `decideNext` builds the archive command with `rc("archive <c> -y")`. `status` already prints the `next` command, so it follows. `openspecCommand` stays for `new change` and the status probe until 075 and 076. Three existing scenarios name `<openspec> archive`. This change modifies them: SCN-CLI-007-6, SCN-LOOP-001-4, and SCN-LOOP-007-3. `skills/specctx-run/SKILL.md` and its two copies get a one line note that the `command` field is the native command. The guidance line of `openspec/config.yaml` that tells how the Purpose reaches a new spec names `specctx archive`. Refs: REQ-LOOP-022, REQ-CLI-010
- D12 Help. `archive` gets a page in `src/cli/help.ts` and a row in `COMMANDS` of `src/cli/args.ts`. The text passes `lint ste --baseline 0` with no disable. The help goldens `tests/fixtures/help-golden/help.out` and `pages.out` are re-recorded with `SPECCTX_HELP_RECORD=1`. The parity goldens must stay, and `tests/parity/run.sh` runs in the same task. Refs: REQ-CLI-013

## Risks / Trade-offs

- The replay can show that OpenSpec 1.x and 2.2.0 wrote different bytes. D4 lists them. If most cases differ, the owner decides whether git or 2.2.0 is the oracle. 2.2.0 is the pinned one.
- Fixture size. The main specs of `query` and `check` are over 20,000 characters, and each case holds a before and an after. `--list` prints the total bytes. The record keeps the smallest 30 eligible cases when the set passes 4 MB.
- A rule of `archive.js` that no fixture shows is a native pass where OpenSpec fails. The goldens bound it, and the pin stays.
- Carry-over from 073. The baseline key of `invalid-spec` uses an index path such as `requirements.2.scenarios`. It moves when an author inserts a requirement. A later change can key by requirement name. This change does not touch it.
- The write is not atomic across the whole folder move on a crash between two renames. The restore covers an error. A power loss leaves a temp file named `*.archive-tmp`, and `check` does not scan it.
