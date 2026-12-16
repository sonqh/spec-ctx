## Context

Issue 74 holds the consumer report and four review rounds. The owner approved the design on 2026-12-15. ADR-015 records it. The facts that bind the design at `a28d12d`:

- `staleFiles` in `src/check/evidence.ts` compares each recorded digest with the tree. `check`, `next`, and `src/graph/trust.ts` all call it through `staleOf`.
- `fileSha256` in `src/util/hash.ts` returns `null` for any read error.
- `next` step 6b in `src/loop/next.ts` prints the reopen chain before the open task rule.
- `src/gate/rerun.ts` has `compare()` for drift and `groupRuns()` for the groups by cwd and command.
- Fail files match `FAIL_RE`. Every evidence reader skips them, and `.ctx/evidence/.gitignore` keeps them out of git.
- `newestEvidenceAt` reads `at`. The gate is due when `gate.at < newest`. An approval counts when `resolved_at > newest`.

## Decisions

- D1 `stale-evidence` keeps its name and becomes a warning. The exit code of `check` comes from the `findings` list, and `level` in `src/check/hints.ts` is never read for it (`src/cli/commands.ts:14`). So the rule moves out of `evidenceFindings` into a new `staleWarnings`, like `manualWarnings`, and prints `warning: stale-evidence <t> <path>`. Its hint names `task reverify <c>`. Issue 74 proposed the new name `changed-since-verify`, and the state `evidence_changed`. Both keep their old names, `stale-evidence` and `evidence_stale`. A rename breaks baselines, the parity goldens, and consumer scripts that filter by name. Refs: ADR-015, REQ-CHK-003.
- D2 A pure helper `staleAgainst(files, read)` is the one comparison for `check`, `next`, layer 1, and `task reverify`. `staleFiles` calls it with a read of the tree, and `task reverify` calls it with S0, so the selection uses the same observation as the write. Evidence with no `files` object reads as stale as a whole, like a damaged file, so `{}` can never give `fresh` or `verified` in `src/graph/trust.ts`. The other change is the `null` rule: a `null` digest matches a path that is absent with ENOENT, and a path that exists again is stale. `trust.ts` needs no change, because `lineVerified` already rejects a falsy digest. A new path in `Files:` does not select a task alone. The owner accepted this. Refs: ADR-015, REQ-CHK-003.
- D3 A new module `src/check/integrity.ts` holds `evidenceInvalid(ev, task)` and `verifyDrift(task, ev)`. `verifyDrift` calls `compare()` of the rerun, so `check` and the rerun read drift the same way. `check --strict` and `task reverify` both run the two rules over every `[x]` task of an active change, before any selection. A file that is not JSON is `evidence-invalid` and no longer `stale-evidence`. A missing or unknown `kind` is `evidence-invalid`. A `kind: manual` record for a task line with a Verify command is `verify-drift`, because `compare()` sees a `null` command against a string. REQ-CHK-026 sits above the IDs 022 to 025 that ADR-014 reserves for the branch `feat/0.8-record-model`. Refs: ADR-015, REQ-CHK-026, REQ-VER-006, ADR-014.
- D4 A new observer `observe(abs)` returns a sha256, `missing` on ENOENT, or `unreadable`. `task reverify` uses it for P. `fileSha256` stays as it is for its other callers. Refs: ADR-015, REQ-TASK-021.
- D5 The algorithm of `task reverify <c>`, in `src/tasks/reverify.ts`:
  1. Load the `[x]` tasks of the change.
  2. Run D3. A finding exits 1.
  3. Build P from the evidence keys, the named files, and the Verify files of every task.
  4. Read S0.
  5. Select with `staleAgainst` over S0.
  6. Group with `groupRuns`.
  7. Run each group with `runCommand` and `verify.timeout_s`, in the ID order of its first task.
  8. Read S1. A difference fails as `verify-mutated`.
  9. On full success, write each evidence file to `<task>.json.tmp-<pid>` and rename it. The temp name does not end in `.json`, because `listEvidence` reads every `*.json` and a crash would leave a fake task.

  No step writes before step 9. Refs: ADR-015, REQ-TASK-020, REQ-TASK-021.
- D6 Each file write is atomic, but the whole batch is not. A stop between two renames leaves some tasks fresh. The next run selects only the rest, so the command is idempotent. Refs: REQ-TASK-021.
- D7 A failed batch writes one `.ctx/evidence/<key>/reverify.fail-<n>.json`, where `<key>` is the change key that names the evidence folder. `FAIL_RE` already matches that name. Step 7c fills `attempt` from these files. The window opens after the newest verification time of the change and after the newest resolved `stage: reverify` question with `task: <c>`. The cap question reuses the text form of REQ-LOOP-002. Step 2 of `next` already blocks a change with an open question. Refs: REQ-LOOP-025, REQ-LOOP-002.
- D13 A hard integrity finding needs its own route. Otherwise `staleOf` reads a damaged file as stale, step 7c prints `repair`, `task reverify` exits 1 on the finding, and the loop repeats with no cap. A drift with fresh files would loop on `gate_due` instead. A new step before 7c takes the earliest task with a finding. For `evidence-invalid` with a Verify command, it returns `repair` with state `evidence_invalid` and `task reopen <t> "evidence-invalid" && task done <t>`. The new `task done` writes valid evidence with the same Verify. A drift is different. A reopen and done would accept a new Verify that may be weaker, such as a smoke test in place of an auth test. The old evidence would be lost. So a drift, and damaged evidence with no Verify command, go to a human (REQ-LOOP-028). `task reverify` keeps the evidence and adds one question with `stage: drift` that names the old and new command and cwd. An approval applies only to the old and new command and cwd that the human reviewed. A later edit to either pair needs a new question. A rejection holds `ask` until the task line matches. 7c skips a task with a finding. An integrity exit of `task reverify` writes no fail file and counts no attempt, because it runs nothing. `input-unreadable` and `verify-mutated` count. Refs: REQ-LOOP-027, REQ-LOOP-028, REQ-CHK-026.
- D14 `QuestionStage` in `src/handoff/questions.ts` gains `reverify` for the cap question and `drift` for REQ-LOOP-028. Refs: REQ-LOOP-025, REQ-LOOP-028.
- D8 Step 6b goes. The new step 7c sits after 7b and before the gate, so the run comes after every rule that can still edit files. It returns the existing action `repair`, because 031/D4 defines `repair` as a ticked task whose evidence needs a Verify run again. The action enum of REQ-LOOP-001 does not change. Refs: REQ-LOOP-008, REQ-LOOP-001.
- D9 `newestEvidenceAt` reads `verified_at ?? at`. The gate test becomes `gate.at <= newest`, so a tie makes the gate due. The approval test is already strict. Refs: REQ-LOOP-026, REQ-LOOP-007.
- D10 `stale_catches` keeps its formula. Its doc marks it deprecated. No new metric and no new source. The `--json` summary of `task reverify` serves the benchmark. Refs: REQ-STAT-003.
- D11 The `repair` bullet of `specctx-run` names `task reverify`. It sorts a failure into three cases: a regression to fix, an obsolete Verify for a human, and an environment fault to report. It forbids weakening a Verify. The `gate` bullet drops its stale route. Refs: REQ-SKL-005.
- D12 This change creates ADR-015. It supersedes the stale clause of ADR-004 and makes the exception to ADR-014. Refs: ADR-015, ADR-004, ADR-014.

## Risks / Trade-offs

- A regression from a later task shows at the end of the change. The Verify of the running task often runs the whole suite, which narrows the gap.
- A failed group makes the next try run the passing groups again. No result cache exists.
- An input that no evidence records escapes the run. This was already true. CI `gate --rerun` covers the git range.
- P covers the evidence keys of every task, so a large change hashes more files once per run. The cost is reading files, not running commands.
- `tests/fixtures/parity-golden/check-strict.out` holds `stale-evidence` as a finding and its old hint. Task 1.1 records the warning form and the new hint, and the verification record lists the golden.
- A Verify that rebuilds a tracked file that the evidence records, such as `src/assets.generated.ts`, fails as `verify-mutated` once. Commit the rebuilt file, then run again.
- The sandbox of this repository runs as root, so a mode 000 file stays readable. The unreadable test uses a path that is now a folder, which gives EISDIR.
- The consumer case was not measured on the consumer repository. Task 5.1 measures a fixture of the same shape.
