# Changelog

This file lists the notable changes in each release of `spec-ctx`. Versions follow semver.

## Unreleased

Change 096-agents-learn. Proof (ADR-017). **After the upgrade, run `specctx init --skills --force` once.** An older `specctx-run` skill does not know the two new actions of `next`. It stops and prints this command. `[skills]` in `spec-ctx.toml` lists review skills for the moments `plan` and `review` (REQ-LEARN-001). `next` returns `skill` for each name, and `specctx ran` records the result (REQ-LEARN-002, REQ-LEARN-003). With an empty list nothing changes. `next` returns `learn` once for a change with a reopen, an attempt cap, a rejection, or a note, also with no `[skills]` (REQ-LEARN-005, REQ-LEARN-006). The agent answers with `learn none`, `learn test`, or `learn propose` (REQ-LEARN-007, REQ-LEARN-008). `learn note` keeps a correction of the user (REQ-LEARN-004). The archive question lists the lessons (REQ-LEARN-009). An open proposal starts the next change and stops at the plan question. `learn drop` ends it (REQ-LEARN-010, REQ-LEARN-011). A task commit now also takes the changed lesson and question files (REQ-LEARN-012). The gate must be newer than each record of a skill and each answer (REQ-LOOP-026). Only a question at the archive stop can approve the archive. Before, an approved answer to any question after the last task did (REQ-LOOP-007). The `specctx-run` skill has both actions (REQ-SKL-011). `next` takes about 3 ms more. The help goldens moved for the new commands. The record is `docs/verification/096.md`.

Change 095-visible-lanes. Coordination and Proof (ADR-016, step 3), from GitHub issue #81. **`task done` now refuses a weak Verify.** A Verify that names test files, with none that covers a cited requirement, exits 1 and does not run (REQ-TASK-014). Before, it passed with a warning. The key `warnings` of `task done --json` is gone. A finding in the baseline does not count. A group in `tasks.md` is a lane. The optional line `After: 1` under its heading lets it run beside other groups (REQ-LOOP-029, REQ-LOOP-030). A plan with no such line keeps its order. `specctx lanes` shows each lane and who holds it, from git and the files (REQ-LOOP-031, REQ-LOOP-032, REQ-LOOP-035). `next` gives each worktree a free lane. With none, it returns `stop` with the new state `lanes_busy` and names each `git merge` command (REQ-LOOP-034, REQ-TASK-001). `task start` exits 1 when another place holds the lane or a running lane shares a file. `--here` takes the lane over (REQ-LOOP-033). `check` gains the hard rule `bad-after` and the warnings `unseen-after`, `lane-overlap`, and `shared-req` (REQ-CHK-027, REQ-CHK-028). The `specctx-run` skill and the `tasks.md` template show the line (REQ-SKL-010). `next` takes about 45 ms more. The help goldens moved for the new command. The record is `docs/verification/095.md`.

Change 094-state-across-branches. Coordination (ADR-016, step 2). **Upgrade each clone, the CI, and a pinned version at the same time.** Version 0.8.0 and older do not see the new question files, so their `next` can pass an open question or a rejection. `id new` also counts the IDs of the other worktrees and of the branches that `HEAD` does not contain (REQ-IDS-008). `new change` refuses a taken change number and names the next free one (REQ-CLI-019). Each question is one file under `.ctx/questions/`, and the old `questions.json` stays readable (REQ-HND-002, REQ-HND-006). `handoff resolve` takes `<n>-<key>` when two open questions have one number (REQ-HND-005). The newest question by time decides a stop (REQ-LOOP-015). Git ignores `.ctx/handoff.md`, and `init` adds the line (REQ-HND-001, REQ-HND-008, REQ-DIST-002). `status` prints a note while git tracks the file. Run `git rm --cached .ctx/handoff.md` and commit. No spec-ctx commit puts an ignored path back into git. In a trial with two worktrees, 0.8.0 gave three merge conflicts, one double change number, and one double requirement ID. This version gives none (REQ-HND-007). The record is `docs/verification/094.md`.

Change 093-restart-keeps-base. A bug fix for the proof job (ADR-016, step 1), from GitHub issue #65. A second `task start` of the current task keeps the files that changed since the first one. So `task done` puts them in the evidence and in the task commit (REQ-TASK-022). A start of another task between the two still writes a fresh base. `task done` prints `warning: changed files left out of the commit` for each tracked file that still differs from HEAD, outside `.ctx/` and `.claude/` (REQ-TASK-023). It adds no such file and keeps the exit code. The `specctx-run` skill names the warning. No golden changed. The record is `docs/verification/093.md`.

## 0.8.0

Change 091-id-kinds. Layer 1. A project declares its own ID grammar in `[[ids.kind]]` tables of `spec-ctx.toml` (REQ-IDX-016). The scan indexes each heading or title site of a declared kind (REQ-IDX-017). `Refs:` lines, `query`, `related`, `bundle`, and `context` resolve the IDs, and `query --kind` takes a declared kind (REQ-IDX-018). The port of change 078 fixes five review gaps (REQ-IDX-004). A kind edit now rebuilds the index. A pattern runs alone. A named group is a config error. A pattern never takes a task ID. A declared entry under `## REMOVED` gets the status removed. No declared kind defines an ID under `openspec/`. A `files` glob there is a config error, and the scan skips such files and symlinks to them (REQ-IDX-021, ADR-014). `check` gains the advisory `kind-without-entry` (REQ-CHK-024). It also gains the hard rule `duplicate-task-id` for every repository, with or without a kind (REQ-CHK-023). `baseline write` records an old duplicate as debt. With no kind declared, the index and every golden stay the same. `decisions/retired-ids.md` retires the 30 IDs of the 078 branch and of the parked change 079. The record is `docs/verification/091.md`.

Change 090-validate-known-diffs. The weekly upstream check failed on OpenSpec 2.4.1, issue #73. Its validate warning lists the new `.openspec.yaml` key `preset`. The validate recorder now reads `tests/fixtures/validate/known-diffs.json` in compare mode (REQ-GOV-031). An entry skips a difference only when the exit and every verdict equal the 2.2.0 golden and the sha256 of the output matches. A difference line prints that sha256. No stdout or bad JSON from upstream gives a line that no entry matches. One entry covers 2.4.1. `docs/upstream.md` names the difference and a `preset` case where the native validate fails and upstream passes.

## 0.7.4

Change 089-reverify. A layer 2 bug fix (ADR-007, ADR-015). A consumer on 0.7.3 spent 42 runs, about 70 minutes, and 42 evidence commits on stale evidence chains. Stale evidence is now a warning of `check --strict`, not a finding (REQ-CHK-003, REQ-CHK-006). The new command `task reverify <c>` selects the done tasks with `kind: command` whose files changed, and runs each Verify group once (REQ-TASK-020). It reads every input before the runs and again after them. It writes evidence only when every group passed and no input changed (REQ-TASK-021). It never reopens a task, ticks a box, or commits. Evidence gains the optional `verified_at` (REQ-TASK-004). Two hard rules keep the record true: `evidence-invalid` and `verify-drift` (REQ-CHK-026). `next` asks for one reverify after the last open task, in place of one reopen and done per task (REQ-LOOP-008). A failed batch is one attempt (REQ-LOOP-025). The gate and the archive approval compare with `verified_at` (REQ-LOOP-026). Damaged evidence gets its own repair (REQ-LOOP-027). A changed Verify goes to a human with a `stage: drift` question that takes `--approve` or `--reject` (REQ-LOOP-028, REQ-HND-004). The skill names the three kinds of failure and forbids a weaker Verify (REQ-SKL-005). ADR-015 deprecates `stale_catches` (REQ-STAT-003). The change removes REQ-LOOP-010. On the consumer shape of 13 tasks with one shared Verify, the old route ran the Verify 13 times with 13 commits. `task reverify` runs it once with no commit.

## 0.7.3

Change 088-query-log. Layer 1 measurement (ADR-010 item 3.6). A `context`, `task start`, or `bundle` run adds the key `q` to its journal line. `q` holds the asked IDs, the IDs whose card lost its body, and counts, and only IDs of kind requirement, scenario, and ADR (REQ-JRN-009, REQ-JRN-011, REQ-JRN-012). A line with `q` stays under 4 KB, and a throw in the builder never changes a run (REQ-JRN-010, REQ-JRN-015). `specctx report` prints a `## Query log` section with the lost IDs and the `bundle` follow-ups of each `context` run, inside a 30 minute window (REQ-JRN-013, REQ-JRN-014, REQ-JRN-016). The recall report gives `labelled_body_lost`, its mean, and `bodies_by_reason` (REQ-STAT-018, REQ-STAT-019). The external figures are proxies, because no agent ran on those repos. `context` costs about 4 percent more for the journal write. `SPECCTX_JOURNAL=0` turns it off. No `context` output and no golden changed. The record is `docs/verification/088.md`.

## 0.7.2

Change 087-context-first-touch. Layer 1 retrieval for the first touch of a stranger (ADR-014, order item 6). `context` with free text exits 2 and prints `to search by words, run: specctx query <words>` on stderr, with the `[cli] run` prefix and shell quoting (REQ-QRY-035). A task that cites no indexed requirement now gets the main requirements of its change deltas, with the reason `delta of <key>`. A delta header with no ID resolves by its capability and its folded title (REQ-QRY-036). `query` ranks with BM25 and keeps the weights 3, 2, and 1 as boosts. It falls back to the entries that hold some terms and prints a `note:` on stderr (REQ-QRY-001, REQ-QRY-033, REQ-QRY-034). `query --exact` keeps the old rule. `scripts/recall.mjs` reports `recall_without_delta`, the delta share, `query_p95_ms`, and `query_recall_at_10` (REQ-STAT-016, REQ-STAT-017). On the 3 external repos of 085, `recall_without_delta` stays between 0.03 and 0.08. `query_recall_at_10` rises from about 0 to between 0.05 and 0.13. Requirement recall reaches 1.00 by construction, because the labels and the fallback use the same header rule. On repos without IDs, `context` for an uncited task now fills most of the 8,000 budget, and many cards print `body omitted`. Behavior change: the default `query` order changed. `query --json` now returns the partial matches of the OR fallback where it returned an empty array. `query --exact` restores the old behavior. `docs/verification/087.md` holds the numbers. Goldens moved: `query.out`, `help.out`, and `pages.out`.

## 0.7.1

Change 086-issue-fixes. Layer 2 bug fixes and docs (ADR-007). Fixes for 0.7.1 from GitHub issues #54, #56, #57, #59, #62, #63, and part a of #64. The archive recorder maps the error mark `✖` to `×`, so the weekly upstream check no longer fails on the mark that a terminal picks (REQ-GOV-028). A failed task commit or `commit` command names the last line of the git output, then up to 10 lines under `git output:`. A hook prints its cause last (REQ-TASK-018). `commit plan` prints `left out: <path>` for each changed path it does not commit, and the commit module lists both sides of a `git mv` (REQ-LOOP-020). `task reopen` keeps a diff base in its local record, so the repair that `next` prints keeps its diff. `.ctx/current.json` does not change (REQ-TASK-019, REQ-TASK-010). `lint tells` and `lint ste` exit 2 when no file is named and stdin is empty (REQ-LINT-004). The reference no longer names `init --tools` or `--no-animation`, and a test checks the `init` flags of the reference (REQ-GOV-029). The README names a local install for an agent that calls spec-ctx often. Three tests and one recorder script now pass on macOS. See `docs/verification/086.md`.

Change 085-external-recall-bench. A layer 1 measurement (ADR-014, order item 5). The recall benchmark now runs on 3 public OpenSpec repos that the owner does not own. They are interlock, spek, and FylloCode. Each has a pinned commit and 20 tasks. A script derives the labels from the task text and the delta, with no hand tag and no commit (REQ-STAT-011). `scripts/recall-external.mjs` generates a label file from a seed and checks it again byte for byte, apart from `tool` (REQ-STAT-012). `scripts/recall.mjs` gains the `archived-text` candidates, which need no git history (REQ-STAT-013). `scripts/recall-external.sh` clones each pin, writes the scan table, runs `adopt`, checks the labels, and runs the benchmark (REQ-STAT-014). The report gives the median labels per task and the gap to the 0.9 target, and says `not met` (REQ-STAT-015). The baseline of 2026-12-05 is requirement recall 0.00 on archived tasks, because `adopt` writes no ID into archived deltas. The raw recall is 0.03 to 0.08. Every file hit comes from a path that the task text names. Without those cards, recall is 0. The 0.9 target is not met. The benchmark did not measure active tasks. It is the baseline for change 086. No engine code changed. See `docs/verification/085.md`.

Change 084-upstream-compat-contract. A governance change (ADR-014, order item 4) that makes the contract C1 to C7 testable. The four recorder scripts gain `--compare --version <v>`. It runs upstream at that version, diffs against the stored goldens, writes nothing, and exits 1 on a difference. `--record` keeps the pin and refuses `SPECCTX_UPSTREAM_CMD`. The new `scripts/upstream-check.mjs` runs `adopt`, `new change`, `archive`, and the `init` templates in temp dirs and asks upstream to validate the result. `scripts/upstream-keys.json` lists the config keys that upstream defines, and a test checks the keys that spec-ctx writes. The new workflow `.github/workflows/upstream.yml` runs each week for the floor 2.2.0 and the npm latest version. It is no required check. A failure opens or updates one `upstream-drift` issue in this repository. The new page `docs/upstream.md` serves a repo that uses both CLIs. REQ-GOV-021 to REQ-GOV-025 are new, REQ-GOV-015 names the new scripts, and REQ-SKL-008 drops a phrase that REQ-GOV-020 bans. See `docs/verification/084.md`.

Change 083-task-commit-git-rm. A bug fix of layer 2. With `[loop] commit = "task"`, `task done` left out a file that the task removed with `git rm`, and the lead committed it by hand. `commitPaths` kept only the paths that the index lists, and `git rm` takes a path out of the index. A path now counts as tracked when the index lists it or `HEAD` holds it. A deletion joins the task commit the same way for `rm` and `git rm`, even for an unrelated tracked file. Staged additions and changes of other paths stay staged (REQ-TASK-013). See `docs/verification/083.md`.

## 0.7.0

Change 082-openspec-gate-opt-in. A layer 2 change that keeps the gate honest about the grammar (ADR-014, decisions 3 and 4). With `[gate] openspec` or `SPECCTX_OPENSPEC` set, `gate` runs `<command> validate --all --no-interactive --json` after the native validate and prints `upstream: ok` or `upstream: fail`. It names each item where the two verdicts differ and says that this is a spec-ctx bug (REQ-DIST-022, REQ-DIST-023, REQ-DIST-024). The variable wins, and a set but empty value is off. By default `gate` runs no OpenSpec process. A repo that still holds the 0.6.0 key opts in again, and a baselined fault fails `upstream`. Set the key to `""` to stop. The docs and the skill say that spec-ctx works with or without the OpenSpec CLI (REQ-GOV-020). See `docs/verification/082.md`.

Change 081-scenario-match-by-name. A bug fix that restores ADR-014 contract C5. The validator and `archive` match a scenario by its exact full title, with the multiplicity rule of OpenSpec `diffScenarioNames`. A scenario retitle is a REMOVED block plus an ADDED block with a new ID. A MODIFIED block may not omit a retired scenario. `check` and `archive` now agree with OpenSpec, and both refuse it. REQ-CHK-020 and REQ-CHK-021 go. SCN-CHK-016-6 covers the title match. SCN-GOV-002-2 covers a retired ID that an active change uses again. See `docs/verification/081.md`.

Change 080-readme-truth. A layer 2 document change that steers a reader to layer 1 (ADR-014, item 1). The README is a benefit-first introduction of 140 lines, down from 285. It leads with four outcomes. They are the context of one task, traceability, a task that closes only after its Verify command passes, and a resume in a new session. It says "Listed in the OpenSpec Community", never endorsement, and that spec-ctx works with or without the OpenSpec CLI. It names the files that `init --all` and `adopt` write and how to undo `adopt`. `## Measured` says that the numbers are self-reported. `## Limits` says what 0.6.0 runs. The toy project block moved to `docs/getting-started.md`. The graph, the loop skill, the journal, and the Action security boundary moved to `docs/reference.md`. The change modifies REQ-GOV-006, REQ-GOV-012, REQ-GOV-013, REQ-GOV-014, and REQ-DIST-012, and adds REQ-GOV-016, REQ-GOV-017, and REQ-GOV-019. No code in `src/` changes. See `docs/verification/080.md`.

Change 077-task-commit-new-files. A bug fix of layer 2. With `[loop] commit = "task"`, the task commit left out new files in changes 073 to 076. The evidence rule dropped every file named `tasks.md`, so 26 fixture files and more never reached a commit. The rule now skips only `openspec/changes/<name>/tasks.md` and the same file under `archive/` (REQ-TASK-009, REQ-TASK-015). The commit holds the changed skill copies under `.agents/skills` as well (REQ-TASK-017). After the commit, `task done` prints one stderr warning that lists the untracked files that it left out, and names the fix. It adds no file, and `--json` prints no such line (REQ-TASK-016). The `specctx-run` skill says what to do on it. See `docs/verification/077.md`.

Change 076-no-openspec-cli. ADR-011, version 0.7, the last change. spec-ctx runs by default with no OpenSpec CLI at run time. `init` runs no version probe, writes no `openspec` key, and makes the missing `openspec/` layout (REQ-DIST-002). `[gate] openspec` loads with any value and `gate` prints one note on stderr. `SPECCTX_OPENSPEC` has no effect (REQ-DIST-020). Change 082 turned both into an opt in again. A root is a project when it holds `spec-ctx.toml` or `openspec/`, and the error names `specctx init` (REQ-CLI-018). `scripts/no-openspec.sh` puts a shim for the OpenSpec CLI first on the PATH of `ci:local` and CI, and the run fails when a step calls it (REQ-GOV-015). The path tests, the schema tests, the README, `CLAUDE.md`, the skill, and the archive guidance use native commands. SCN-DIST-002-9 and SCN-DIST-002-10 are retired. See `docs/verification/076.md`.

Change 075-native-planning. ADR-011, version 0.7, the third change. New command `specctx new change <name>` creates `openspec/changes/<name>/.openspec.yaml` with the layout, the name rules, and the refusals of OpenSpec 2.2.0 (REQ-CLI-017). `next` reads the planning state from the files of the change and runs no OpenSpec process (REQ-LOOP-023, REQ-LOOP-024). The plan stop with no change prints `<run> new change <name>`. A schema other than `spec-driven` gives `stop` with the state `planning_unsupported`. The `specctx-run` skill carries its own planning steps and the skeleton of each artifact (REQ-SKL-008). REQ-DIST-016 no longer names the status probe.

Change 074-native-archive. ADR-011, version 0.7, the second change. New command `specctx archive <change> [-y]` merges the delta specs into `openspec/specs/` and moves the change to `openspec/changes/archive/YYYY-MM-DD-<name>/`, with the layout of OpenSpec and no OpenSpec process. It refuses and writes nothing on the pre-checks of OpenSpec 2.2.0, on a malformed target spec, and on a rebuilt spec with a validator error. The proposal rules print as warnings. `next` and `status` print `<run> archive <c> -y`. A replay of 30 archived changes of this repo and 5 capability chains matches git history. It matches the OpenSpec 2.2.0 result for the 6 cases that older OpenSpec wrote differently. REQ-CLI-013, REQ-CLI-014, REQ-CLI-015, REQ-CLI-016, REQ-CHK-019, REQ-LOOP-022. See `docs/verification/074.md`.

Change 073-native-validate. ADR-011, version 0.7, the first change. `check --strict` and `gate` run with no OpenSpec CLI and no network. A native validator in `src/validate/` gives the verdict of `openspec validate --all --strict` of the pinned 2.2.0 for the grammar of this project. 37 fixture repos hold the saved output of 2.2.0 as goldens, and tests read only those. `check --strict` reports `invalid-spec` for each fault, and `baseline write` records it by file and detail. A placeholder Purpose is a hard finding in `--strict`. An empty Purpose is an `invalid-spec` error. The native `validate` step of `gate` starts no process. The opt in `upstream` step of change 082 follows it. The parity golden `check-strict.out` gains 4 lines for the planted change. REQ-CHK-014, REQ-CHK-015, REQ-CHK-016, REQ-CHK-017, REQ-CHK-018, REQ-CHK-011, REQ-CLI-004. See `docs/verification/073.md`.

Change 072-verify-oracle. GitHub issue #42, finding 1. A Verify command that runs tests of another requirement closed a task with no proof of the cited one. `check --strict` reports `verify-misses-req` for a ticked task of an active change. It fires when the Verify names test files and none of them has a `Covers:` tag for a cited REQ. Plain `check` prints it as a warning, and `baseline write` records it. A Verify that names no test file gives no finding. A passing `task done` prints the warning on stderr, and `--json` gains `warnings`. `next` returns `repair` with the state `oracle_missing` and a `task reopen` command before the gate. On this repo, 21 of 342 tasks run test files that cover no cited REQ. REQ-CHK-013, REQ-TASK-014, REQ-LOOP-021. See `docs/verification/072.md`.

Change 071-one-evidence-file. An owner request of 2026-11-29, after change 070. `task reopen` deletes the evidence file and writes no `.reopened-<n>.json` copy. Git history keeps the old evidence. The reason, the time, and the old `diff` wait in `.ctx/local/reopen/`, which git never sees. The next close adds them to the `reopens` list of the new evidence. With no local record, the close reads the list from the evidence in `HEAD`. The repair carry reads the local record first, then the newest old copy. `stats` counts `stale_catches` from `reopens` and from the old copies. `task reopen` no longer prints `Old evidence: <path>`, and its `--json` gives `evidence: null`. The 181 old copies stay. Change 069 left 16 tracked evidence files for 8 tasks. Under this rule it leaves 8. REQ-TASK-005, REQ-TASK-010, REQ-STAT-003. See `docs/verification/071.md`.

Change 070-commit-per-task. ADR-012. An owner request ahead of the order of ADR-010. With `[loop] commit = "task"`, `task done` writes one git commit per task after a pass, a manual close, or a repair run. The commit holds the files of the evidence and its diff, the deleted paths, the evidence files, the changed skill copies, and `tasks.md`, with `git commit --only`. The subject is `<task id>: <task text>` and the body names the requirements and the Verify command. A failed commit keeps the task done and names `specctx commit task <id>`. New command `specctx commit task|plan|archive`. The plan commit holds the change folder, its ADRs, and the session files. The archive commit holds the files of the archive steps and prints each other changed path as `left out:`. The `specctx-run` skill runs both stop commits. The default is `"off"`. This repository sets `"task"`. REQ-TASK-013, REQ-LOOP-020, REQ-SKL-007. See `docs/verification/070.md`.

Change 069-issue-fixes. GitHub issues #35, #36, #37, #38, #39, #40, and #43 from users of 0.6.0. `task done` writes the full output of each Verify run to `.ctx/local/verify.log`, and a failure prints `full output: .ctx/local/verify.log` before the refusal line. Before, a test runner that printed the failing test first and a summary last left the cause out of the 20 line tail (REQ-TASK-011). `.ctx/local/` keeps its own `.gitignore`, so the log never reaches git. `package.json` maps a second executable, `spec-ctx`, so `npm exec --package=spec-ctx -- spec-ctx` runs (REQ-DIST-019). `status` reads the current task from `.ctx/current.json`, as `next` does (REQ-HND-003). `handoff ask`, `handoff resolve`, and the cap question of `task done` migrate the questions of an old `handoff.md` before the first write of `questions.json`. Before, a `handoff ask` after an upgrade lost them (REQ-HND-002). `task start 1.1` works when one active change holds task 1.1. Two or more matches exit 2 with `Did you mean` and the full IDs (REQ-TASK-012). `check --strict` reports `spec-length` for a delta requirement over 500 characters, so the agent sees it after each task and not only at the gate (REQ-CHK-012). `help gate` and the reference name the skip of `synonym-rotation` in the lint step (REQ-CLI-011). The reference names the commit of ste-humanize-skill that the lint port matches (REQ-LINT-001). See `docs/verification/069.md`.

Change 068-impact. ADR-010 item 3.5, layer 1. New command `specctx impact <file>`. It prints the requirements that the file touches by tag and by task line, each with its reason and a `verified` or `unverified` label. It prints the active tasks that cite them, each as `fresh`, `stale since <path>`, or `no evidence`. It prints the `Verify:` commands of those tasks and of archived tasks as one plan, once each, with active tasks first. A command that names a missing file stays out. The plan shows 10 commands and `--all` shows the rest. `--archived` lists the archived tasks. `--json` prints the same facts. A file with no links prints `no links: <path>`. A bad path exits 2, as `related` does. `Trust` gains `citing` and `task`. REQ-QRY-028, REQ-QRY-029, REQ-QRY-030. See `docs/verification/068.md`.

Change 067-archive-hygiene. ADR-010 item 3.4. Two bugs cost a manual step at every archive. `openspec archive` wrote `TBD` as the Purpose of a new capability, and `validate --strict` failed on it. `check --strict` now reports `delta-without-purpose` for a delta of a new capability with no `## Purpose` text, and `next` returns `gate` instead of `archive` until the delta has one. OpenSpec copies that section into the main spec. A `TBD` or `TODO` Purpose in a main spec is a `placeholder-purpose` warning. `stats --write` rebuilt the whole file of the day, so old rows moved and the gate rows fell when the local log was short. It now keeps the old change rows and adds rows for new changes. It keeps the three gate rows as one set when the log is shorter. It reads the spec text size from the file. It also sets the total row under `## Measured` in README.md. The archive guidance says so. REQ-CHK-011, REQ-LOOP-019, REQ-STAT-009, REQ-STAT-010, REQ-STAT-005, REQ-GOV-009. See `docs/verification/067.md`.

Change 066-stale-by-tag. ADR-010 item 3.3. `task done` recorded every file that carried a tag of a cited requirement, so a later task that edited one of them made an earlier task stale. Across changes 059 to 065, 107 of 165 recorded files came from a tag alone. Evidence `files` now holds the files that the task line names, that its Verify command names, and that the git diff touched since `task start`. A tag alone adds nothing. `task start` writes `base` into `.ctx/current.json`. New evidence has a `diff` field. A repair run carries the `diff` paths of the reopened copy forward. With no git or no `task start`, `task done` prints one note on stderr. Evidence of archived tasks does not change. On the replay of 061, `verified` lines of `context` fall from 70 to 64. REQ-TASK-009, REQ-TASK-010, REQ-TASK-004. See `docs/verification/066.md`.

Change 065-scan-glob. GitHub issue #29. With a `[scan] changes` glob that is not `openspec/changes/**`, the scanner named every change `main`, so two tasks `1.1` shared the ID `main/1.1`. A change now takes its name from the first folder under the fixed prefix of the glob that matched. The `archive/` rule and the date strip stay. A file directly under the prefix has the change `main`. The query commands pass the rules to the graph walk. The default glob gives the same index as before, except that `openspec/changes/archive/tasks.md` has the change `main`, not `archive` (REQ-IDX-015).

Change 064-body-recall. The recall report gains `body_recall`, the share of cited requirement bodies that print, and the means of `body_omitted` and `truncated` IDs per `context` run (REQ-STAT-008). The cards of the second and later lines of one file, and the `named by` cards, now fill after the bodies of cited requirements (REQ-QRY-027). On this repo `body_recall` rises from 0.80 to 0.83 and recall falls from 1.00 to 0.98. The rule applies to every bundle, so `related` and `bundle <REQ>` also fill those cards after the cited bodies when the budget is tight. See `docs/verification/064.md`.

## 0.6.0

Change 062-trust-labels. Every card ends with trust labels. The fifth column is the provenance of the link: `declared`, `tagged`, `structural`, or `verified`. A task card adds `fresh`, `stale since <path>`, or `no evidence`. A requirement card adds `verified` or `unverified`. `--json` lists the printed blocks with both labels and gives `used`, the length of the blocks. The first four columns do not change. REQ-QRY-023, REQ-QRY-024, REQ-QRY-025, REQ-QRY-026.
Change 063-readable-caps. `adopt` finds families: three or more capability folders with one first kebab segment. Each member takes a six letter code, three letters of the first segment and three of the rest, so `cli-config` is `CLICON` and `cli-version` is `CLIVER`. A collision falls through to the old candidates. The dry run and the report name each family and its prefix. REQ-ADOPT-012.

Change 061-one-path. ADR-008 item 5: one path for an existing project. `init` reads the specs with the adopt planner and ends with `next: specctx adopt` when headers need an ID. It ends with `next: specctx context <task>` when the specs hold IDs and a task is open (REQ-DIST-017). `init --json` adds `needs_id` and `next`. When no header needs an ID, `init` may write the gitignored `.ctx/index.json`. `adopt` ends with the gate step and then `next: specctx context <task>` (REQ-ADOPT-011). `init` warns when `.gitignore` ignores `.claude/` or `.agents/`, with or without `--skills` (REQ-DIST-018). The README gets `## Try it on your own OpenSpec repo` (REQ-GOV-014). A stranger now types 3 commands from `init` to a `context <task>` with spec blocks. Before, `init` ended with `next: specctx status` and no output named `adopt`. A stranger who knew `adopt` needed 4 commands. The record is `docs/verification/061.md`.

Change 060-useful-bundle. `context`, `bundle`, and `task start` print the card of each depth 1 entry before any body that is not requested (REQ-QRY-020). A card whose body did not fit ends with `| body omitted`, and `--json` lists those IDs in `body_omitted`. `truncated:` now names only entries with no card. A task also gets one card for each file that its line names, with the reason `named by <task>` (REQ-QRY-021), and archived tasks now record `paths` (REQ-IDX-009). A task that cites no requirement that the index holds gets a `note:` line (REQ-QRY-022). `scripts/recall.mjs` reports `card_only` (REQ-STAT-007). Recall at budget 8000 on this repo went from 0.70 to 1.00 (0.85 without the `named by` cards), and on the frozen clone from 0.34 to 1.00. The index grew by 4.2 percent. See `docs/verification/060.md`.
Change 059-intake-bugs. GitHub issues #13, #15, and #16 from the ADR-009 bug intake. `id new` reserves nothing, so a second call before `build` prints the same ID. The help page of `id new` and the `specctx-run` skill now say so and name `--count <n>`. `errInfo` skips a journal frame whose file is not an absolute path, such as `node:internal/...` or `<anonymous>`. `report --json` exits 2, and the `report` page lists no `--json`. New REQ-IDS-006, REQ-JRN-007, and REQ-JRN-008.
Change 058-nested-npx-env. GitHub issue #19. Under `npx --package=<spec> specctx ...`, npm sets `npm_config_package` and may set `npm_config_call`. A nested `npx` read them and ran the OpenSpec package string as a command. `init` fell back to `@latest` and `gate --strict` failed at the validate step. A new function, `childEnv`, copies the environment without the two variables. Four child processes use it: the validate step of `gate`, the `init` version probe, the status probe of `next`, and the Verify runner. A Verify command no longer sees the two variables. The git spawns do not change. New REQ-DIST-016.
Change 054-recall-benchmark. A new script, `scripts/recall.sh`, measures how many expected entries a `context <task>` prints within 8,000 characters. It runs on this repo and on a frozen clone of `sonqh/OpenSpec-spec-ctx`. It reads 20 hand labelled tasks per repo from `bench/recall/` and writes a Markdown and a JSON report to `docs/metrics/`. It adds no CLI command and no runtime dependency. The first baseline is in `docs/metrics/recall-2026-11-06.md`. New REQ-STAT-006.

## 0.5.0

ADR-008 sets the order of work for 30 days: a stranger gets a useful `context <task>` on their own repo within 5 minutes. The owner accepted it on 2026-11-04.

Change 057-run-journal. spec-ctx keeps a local run journal in `.ctx/local/runs.jsonl` and has a new command, `specctx report`. The journal holds the command name, the exit code, the run time, and closed signals. It holds no flag value, path, ID, or text. `specctx report` prints a Markdown report with the north star of ADR-008, p95 time per command, signal counts, and the last internal error. A user files it with `gh issue create`. `SPECCTX_JOURNAL=0` turns the journal off. An exit 3 now ends with one line that points to `report`. ADR-009 records the owner decisions of 2026-11-05 and lifts the freeze of ADR-008 item 4. New REQ-JRN-001 to REQ-JRN-006.

Change 056-evidence-hygiene. Three bug fixes in the evidence that `task done` writes. A failed `task done` keeps `.ctx/evidence/.gitignore` with the line `*.fail-*.json`, so fail files stay out of git with no new `init` run. REQ-LOOP-017. Fail files from another clone no longer count toward the attempt cap. Without a `.ctx/current.json` for the task, no earlier fail file counts. A failed run then writes `current.json`, so the cap still stops a loop that never ran `task start`. Evidence copies `started_at` only after `task start`. REQ-LOOP-018. The stderr tail in evidence, in fail files, and in the cap question shows the project root as `.` and the home directory as `~`. `verify.command` and the printed output do not change. REQ-TASK-008.

Change 055-governance-deferred. `bun run ci:local` passes again while a change is open. The governance test SCN-GOV-001-1 did not know the `deferred:` notice of 052. So it failed on every branch with an active change that held an open task. The test now treats the notice as advisory, as REQ-CHK-010 says. A new case, SCN-GOV-001-2, adds an open change to a copy of the repository, so the test holds on `main` too. REQ-GOV-001.

Change 053-try-offline. CI is green again. The two try-it tests of 051 reached the network through `npx` and raced with `tests/adopt/write.test.ts` in the parallel vitest run, so npm failed with `ENOTEMPTY`. `scripts/try.sh` now sets `SPECCTX_OPENSPEC` to the OpenSpec stand-in, as REQ-GOV-013 asks. The README block test does the same. A recording `npx` in both tests guards against a new call. REQ-GOV-012, REQ-GOV-013.

Change 052-check-deferred.

### Added

- `check --strict` prints a `deferred:` line for each active change that has an open task or no task, and delta requirements or scenarios with no test. The test rules wait for the last task of a change. Before, a clean result hid what they left unchecked. The line reads `deferred: <change>  <n> untested delta items, <k> open tasks`. A count of 1 is singular. The count ignores the baseline. It sits before the `baselined:` line. It is not a finding, and the exit code does not change. `check --strict --json` always holds a `deferred` array of `{ change, untested, open }`. `gate` prints no `deferred:` line. A change with delta items and no task is now reported, with `0 open tasks`. REQ-CHK-010.
- REQ-CHK-004 now says that only the `deferred:` lines and the `baselined:` line may follow the rule lines. It also says that the JSON stays as it was, except for REQ-CHK-010.

Change 051-try-it.

### Added

- The README has a section `## Try it in two minutes` with one block to paste. It builds a toy project and runs `init`, `adopt`, `status`, `task next`, `task start`, a refused and a passing `task done`, `context add-mfa/1.1`, `context src/login.ts`, and `handoff write`. A test runs the block with the local build under bash. REQ-GOV-012.
- `scripts/try.sh` tells the same story from a clone, on the demo project, with the local `dist/cli.js`. It ends with `context add-mfa/1.3` and removes its temp dir. A test runs it. REQ-GOV-013.
- `tests/helpers.ts` has `cleanEnv()`, which drops `SPECCTX_RERUN` and every `GIT_*` variable from the environment of a spawned run.

### Changed

- The README is shorter, 254 lines instead of 419. These sections moved to `docs/reference.md`: install, the path for an existing project, the context budget rules, and the commands. The config reference, the environment variables, the markdown linters, and the Action rerun moved too. The reference text moves. The README keeps shorter forms of the demo steps and drops the long sample output of `related 045`. REQ-GOV-006.

Change 050-requested-context-always-kept.

### Changed

- The help of `context` and `bundle` and the README say that `--budget` limits the blocks. The `truncated:` line is not in the limit, so the output can be longer than the budget. The output does not change. The help golden has a new record for this text. REQ-QRY-003.
- A requested block always prints, also when it is longer than `--budget`. This holds for `context`, `bundle`, and `task start`, so the task line always prints. Before, the input dropped while smaller neighbors stayed. The main version of a requested ID stays too, so no requested ID is ever in the `truncated:` line. When the kept blocks pass the budget, the output ends with `over budget: <used> of <budget> characters`. A requested decision prints once. A negative `--budget` exits 2. When every block fits, the text does not change. REQ-QRY-018, REQ-QRY-014.
- `bundle --json` and `context --json` add `chars`, `budget`, and `complete`. `text` and `omitted` do not change. `bundle --block --json` gives `budget: null`. REQ-QRY-019.
- The README says that `check --strict` checks the coverage of an active change only when the change has no open task. REQ-CHK-008, REQ-CHK-009.

## 0.4.1

Change 049-index-same-ms-stale.

### Fixed

- A write in the clock tick of `build` no longer leaves a stale index. `build` reads the file system clock before its walk and sets the mtime of `.ctx/index.json` to it. A load rebuilds when the newest file is not older than the index. `build` waits for the file clock to pass a newest file that sits 0 to 50 ms after it. The walk skips `.ctx`. The index bytes do not change. REQ-IDX-014.

Change 048-review-fixes.

### Fixed

- `bundle` keeps a `decision for <ID>` block at depth 1 at every depth. The block of a cited requirement and the block of a second requested ID no longer fall to budget class 3 at `--depth 2`. REQ-QRY-016.
- `handoff resolve` on a plan or archive question needs `--approve` or `--reject`. A plain resolve exits 2. A human no no longer reads as a yes. REQ-HND-004.
- `next` keeps the plan stop or the archive stop after a rejection and names the question. A rejection of the plan holds the stop even after a task started. A resolved question with no verdict is not an approval. The newest question decides. REQ-LOOP-015, REQ-LOOP-016.

Change 043-stranger-commands.

### Added

- `[cli] run` in `spec-ctx.toml` sets the prefix of every command that spec-ctx prints for you to run. The default is `specctx`. It covers the `command` field and the `next:` line of `next`. It covers the `next:` line of `status` and the hints of `check`. It covers the hints and usage errors of the `task` commands, the `blocked:` line, and the `Next:` lines of `init` and `adopt`. One function, `runCommand`, builds them. A source test fails on a bare `specctx <word>` string outside the help text. This repository sets `node dist/cli.js`. REQ-CLI-010.
- `init` writes `run = "npx -y spec-ctx@<version>"` when `npm_command` is `exec`, which npm sets for `npx`. Elsewhere it writes no `[cli]` section. An existing `spec-ctx.toml` keeps its bytes, so an existing key stays. REQ-DIST-015.

### Changed

- Every link and image in `README.md` that points into the repository is an absolute GitHub URL, so the page that npm shows works. A test fails on a relative target. The README says that `adopt --dry-run` exits 1 when headers need IDs. The exit code stays. REQ-GOV-011.

Change 044-day-one-noise.

### Changed

- `check` and `index.json` report no `task-without-req` and no `task-without-verify` for a task under `openspec/changes/archive/`. Every other task rule already skipped the archive. REQ-CHK-001.
- `next` returns `repair` for a ticked task without evidence only when the task has a Verify command. A baselined task without one is skipped. An unbaselined one gets `cite`. REQ-LOOP-013.
- After `adopt` wrote IDs, the output ends with a note to commit the baseline with a `baseline:` subject and a `next:` line for `baseline write`. `adopt` still writes no baseline. REQ-ADOPT-002.

### Fixed

- A passing `task done` resolves the open attempt-cap question of its task, so `next` stops returning `ask`. `task done` now writes that question with `stage: "cap"`. A question with no stage stays open. Plan, design, and archive questions stay open. REQ-LOOP-014.

Change 046-structural-edges.

### Added

- `build` writes a `change/<key>` entry for each change and a `cap/<name>` entry for each capability. One change key gives one entry. An active folder wins, then the newest archive. REQ-IDX-010, REQ-IDX-013.
- A task entry carries a `links` list of the design decisions that its line names, such as `design:045/D2`. It is the only stored link. REQ-IDX-012.
- `related` and `bundle` take a change key or a folder name. A change reaches its deltas and its capabilities. A task reaches the deltas of its change and its design decisions. A requirement reaches its capability, and a capability reaches its requirements when it is the start. A modified requirement shows its main version. The CLI derives these edges from the folder structure when you ask. REQ-QRY-009, REQ-QRY-010, REQ-QRY-011.
- `query --kind cap` and `query --kind change` list the new entries. REQ-QRY-013.

### Changed

- `bundle` keeps entries by class when it passes its budget. First the requested IDs. Then code and test lines. Then specs and active decisions. Last, archived decisions and entries from depth 2. The print order and the `truncated:` line keep their form, and the line lists the omitted IDs in print order. The bundle of REQ-LOOP-001 keeps all 12 code and test lines that it lost before. REQ-QRY-012, REQ-QRY-014.
- Plain `query` returns no `cap` or `change` entry, so the top 20 of a query does not change. REQ-QRY-013.

Change 045-query-by-file.

### Added

- `related <path>` and `bundle <path>` take a file in the repository where they take an ID. The answer lists the requirements, scenarios, tasks, and decisions that link to the file. Each line has its reason: `implements, tag at <file>:<line>`, `covers, tag at <file>:<line>`, or `mentions, in task line`. The answer lists no code or test row. A path that is not a file in the repository exits 2 with one line. A file with no links prints `no links: <path>` and exits 0. REQ-QRY-005, REQ-QRY-006, REQ-QRY-008.
- The index records `paths` on the task entry of an active change. They are the code spans of the task line that look like a path. REQ-IDX-009.

### Fixed

- A code tag line that names several REQ IDs now gives one code entry for each ID. Before, only the first ID counted. A suffix like `REQ-AB-0011` no longer matches `REQ-AB-001`. The parity golden `index.json` has three more entries. REQ-IDX-008.

Change 047-context.

### Added

- `context <task|ID|path|change>` prints the spec text, code lines, and test lines that relate to one input. It gives the output of `bundle` for that input. It takes `--budget`, `--depth`, and `--json`, and exits 2 for no input or for several. REQ-QRY-015.
- `bundle` and `context` for a task put the requirements it cites, and their main versions, in the first budget class. The code and test lines of those requirements come next. The decisions that name them stay. REQ-QRY-016.
- `bundle` and `context` for a file add the code and test lines of the requirements that the file tags, so its own tests appear. `related` of a file does not change. REQ-QRY-017, REQ-QRY-005.
- `task next --json` sets `bundle_command` to the `context` command for the task. REQ-TASK-007.

### Changed

- `task start` prints the `context` answer for the task, with the task entry that it found. It now shows the deltas and designs of the change, and a task with no REQ gets its own line and those deltas. The evidence, the current task, and the Verify command stay the same. REQ-TASK-002.
- `bundle_chars` in `.ctx/current.json` and `context_ratio` in `stats` change meaning from this change. They measure the new `task start` text. Evidence files keep the old value.
- `bundle` takes its input rule from `src/graph/input.ts`, which `context` shares. The errors and exit codes do not change.

## 0.4.0

### Added

- `scripts/replay-rerun.sh <repo> --since <date>` replays `gate --rerun` over the first-parent history of a repository, N runs per commit, in a temp worktree. It writes a JSON line per commit and `summary.md`, and exits 1 for a flaky task. `docs/verification/replay-rerun.md` gives the commands. REQ-VER-008.
- `check --strict` reports `scenario-untested` for a scenario in an ADDED or MODIFIED block of an active change, once the change has a task and no open task. The hint names the `// Covers: <SCN>` tag. Before that, the plan step stays green. REQ-CHK-008.
- `init --skills` without `--schema` writes only the skill folders when `spec-ctx.toml` exists. It no longer appends `adopt-report.md` to `.gitignore`, with or without `--force`. Plain `init` keeps its lines. REQ-DIST-013.
- `id new REQ CLI-009` and `id new SCN CLI-009` exit 2 and name the right command: `id new REQ CLI` or `id new SCN CLI --for REQ-CLI-<NNN>`. REQ-IDS-005.
- The action takes the inputs `rerun` and `base`. With `rerun: true`, `action/run.sh` runs `gate --strict --rerun` and adds `--base <value>` when `base` has a value. It runs no other gate step. The script exits 1 with one line on `pull_request_target` when `rerun` is true. `ci.yml` has a job `rerun` for `pull_request` with `contents: read` and `fetch-depth: 0`. The README states the security boundary. REQ-DIST-010, REQ-DIST-011, REQ-DIST-012, REQ-GOV-010.
- `specctx bundle <REQ...> --block` prints each requirement block as it sits in the spec file. It prints the header, the body, the Refs line, and every scenario. It prints no provenance line, no related entry, and no trailer. An ID that is not a requirement exits 2. An agent can write a MODIFIED delta from it. REQ-QRY-004.
- `specctx next` owns the plan stop. When planning is complete, no task is `[x]`, no task is current, and no question has `stage: plan`, it returns `ask` with `human: true`, the state `plan_stop`, and the command `specctx handoff ask --change <c> "plan ready for <c>. Approve to start the tasks?"`. REQ-LOOP-009.

- `specctx gate --rerun [--base <ref>] [--json]` runs only the rerun step. It finds the tasks that the range closed by ID, from the merge base and HEAD. It runs the frozen Verify command of each one in the evidence cwd and compares the exit code with the evidence. Manual evidence warns. Missing evidence, drift between `tasks.md` and the evidence, and a different exit code or a timeout fail. A weak Verify fails under `--strict`. Tasks with the same command and cwd run once, in ID order, with `CI=1` and `SPECCTX_RERUN=1`. A set `SPECCTX_RERUN` makes the command print one line and exit 0. A failure prints the file and line, the evidence path, both exit codes, the last 20 lines, and a line to reproduce it. The rerun writes no evidence and appends one gate log line with `rerun` in `steps`. A missing merge base fails. REQ-CLI-009, REQ-VER-005, REQ-VER-006, REQ-VER-007.

- `check --strict` reports `uncovered` for a requirement in an ADDED or MODIFIED block of an active change. This holds when the change has a task, no task is open, and no `Covers:` tag names it. A pending REMOVED block gets no finding. The finding no longer waits for the archive. REQ-CHK-009.

### Changed

- Fix (change 042): `action.yml` parses again. The `description` of `rerun` held `base: ${{ github.event.before }}` as a plain scalar, and GitHub rejected the file with "Mapping values are not allowed in this context". The `rerun` and `base` descriptions now name `github.event.before` in words and hold no `${{`. `tests/action/yaml-quotes.sh` fails on any `description` that holds `${{`, and on an unquoted one that holds `: `. `tests/action/selftest.sh` runs it. REQ-DIST-014.
- The gate log line has a `strict` key. `next` counts a gate line only when `ok` and `strict` are both true. A plain `gate` no longer moves `next` to `archive`. A line from before this change has no `strict` key and does not count, so run `gate --strict` once. REQ-LOOP-011, REQ-STAT-005.
- `gate --rerun --base` with forty zeros prints `rerun: base is the zero commit (a new branch), nothing to compare` and exits 0. A base that `git rev-parse --verify <base>^{commit}` cannot resolve prints `rerun: base <ref> is not in this clone. Fetch it or use fetch-depth: 0` and exits 1. A ref that exists but shares no history still gets the no-merge-base line. REQ-VER-013.
- The `Covers:` tag in a test file reads the rest of the line and records every REQ ID on it, with word boundaries. An SCN ID, a space, or a semicolon no longer drops the rest of the line. `REQ-AB-0011` no longer reads as `REQ-AB-001`. REQ-IDX-007.

- `next` ignores a gate log line whose `steps` is exactly `["rerun"]`. A passing `gate --rerun` after a failed `gate --strict` no longer makes `next` return `archive`. REQ-LOOP-011.
- Behavior change: the plan stop ends only on a question that `handoff ask --change <c> --plan` recorded. The plan stop command that `next` prints carries `--plan`. A plain `handoff ask --change` before all tasks are done stores `stage: design` and no longer ends the stop. An older `questions.json` with `stage: plan` still counts. REQ-LOOP-007, REQ-LOOP-009.
- The human form of `next` prints `tasks: none` for an empty list and joins IDs with a comma and a space. The JSON form stays. REQ-LOOP-012.
- `gate --rerun` reports a missing Verify cwd as a `mismatch` with `cwd does not exist: <dir>`, and a spawn error as a `mismatch`. It no longer crashes without a report. REQ-VER-009.
- `gate --rerun` prints `rerun: merge base is HEAD, nothing to compare. On push, pass --base <the commit before the push>` and exits 0 when the merge base is HEAD. The action text and the README say to pass `base: ${{ github.event.before }}` on push. REQ-VER-010.
- The rerun reads the merge base tree with `git ls-tree -z`, so a change folder with a non-ASCII name counts. REQ-VER-011.
- `action/run.sh` with `rerun: true` allows only `pull_request` and `push`. It exits 1 with one line on every other event. REQ-DIST-011.
- `scripts/replay-rerun.sh` reads a bare `YYYY-MM-DD` as midnight. It prints `replay: 0 commits since <date>` to stderr when nothing matches. REQ-VER-012.
- The `reproduce:` line of a rerun mismatch quotes the cwd, so a path with spaces still pastes. REQ-VER-007.
- `specctx next` names the stale tasks when a current task keeps `work`, `fix`, or the cap `ask`. The `reason` ends with `stale waiting: <t>, <t>`. `action`, `task`, `tasks`, and `command` stay. REQ-LOOP-010.
- `specctx-run` runs the command that `next` prints at the plan stop. It names `bundle --block` and says that a MODIFIED block keeps every scenario title. It names the command that refreshes the skill copies, `bun run build && node dist/cli.js init --skills --force`. It warns that `gate` counts the Refs line, and that the CHANGELOG entry goes under `## Unreleased`. REQ-SKL-003, REQ-SKL-006.

- `specctx next --json` has a tenth key `tasks`. It lists every task the action names, and `task` stays the first. For `repair` it lists all stale tasks. The `reason` joins `stale-evidence <t> <file>` per task with a comma. The `command` chains the reopen and done pair of each task with `&&`, so one turn repairs all. The action list does not change. REQ-LOOP-001, REQ-LOOP-008.
- The question that `task done` writes at the attempt cap quotes the failing line of the tail, the same line as the `fix` reason. REQ-LOOP-002.
- `failLine` also matches a line that starts with `(fail)` after trimming. `bun test` prints that line for a failed test. The `fix` reason and the attempt-cap question quote it. The order and the fallback stay. REQ-LOOP-006.
- A `spec-ctx.toml` that is not valid TOML gives one line on stderr with the file path and the parse error, and exit 2, in every command. `init` and `adopt` used to print a stack. REQ-DIST-009.
- The `dangling-ref` hint names the likely cause, a tag inside a string literal or fixture text, and the fix. The scan is the same. REQ-CHK-007.
- `stats --write` names its file by the UTC date. The requirement says so now. REQ-STAT-005.
- `specctx-run` says that it overrides two steps of `openspec-propose`, and routes a `stale-evidence` finding of `gate` back to step 1. REQ-SKL-005.
- The archive guidance of this repository names `node dist/cli.js build` for the index rebuild. REQ-GOV-009.

## 0.3.0

### Added

- `check` gets the rule `weak-verify`. It fires on a task line of an active change whose Verify command is only `true`, `:`, `exit 0`, or one `echo` with no `;`, `&`, or `|`. Whitespace around the command does not matter. Plain `check` prints `warning: weak-verify <task> <file>:<line>` and keeps exit 0. `check --strict` and `gate --strict` report a hard finding. The hint reads `Name a test file or a command whose exit code proves the task.` `baseline write` records it like `task-without-verify`. `specctx next` returns `cite` for it before the task starts. REQ-CHK-005, REQ-LOOP-004, REQ-ADOPT-005.
- `handoff ask --change <c>` records the stage of the change in a new `stage` field of the question. The value is `archive` when every task of the change is `[x]`, and `plan` otherwise. At the archive stop under `[loop] archive = "ask"`, `specctx next` returns the command `specctx handoff ask --change <c> "archive <c>?"`. After `handoff resolve`, `next` returns `archive` with `human: false` and the reason `archive approved in question <n>`. An approval lapses when a task of the change closes again after it. REQ-LOOP-007, REQ-CLI-007.
- `specctx next` returns `repair` for the earliest done task of the change whose evidence went stale. The rule runs after the current task closes. The command is `specctx task reopen <t> "stale evidence: <file>" && specctx task done <t>`. The state is `evidence_stale`. REQ-LOOP-008.
- `init --schema` reads `[ids] brackets` from `spec-ctx.toml`. With `true`, the installed templates show `[REQ-<CAP>-NNN]` and `[SCN-<CAP>-NNN-N]` in the requirement and scenario headers, and the merged `rules.specs` items show the bracketed header examples. Task citations, `Refs:` lines, code tags, and `Covers:` tags stay bare. With `false`, every byte stays as before. A rerun after a flip rewrites each template and each rule item that still holds the other form. The output reads `merged openspec/config.yaml rules (<n> replaced)`. An edited template stays without `--force`. The new path test `tests/paths/fresh-brackets.sh` runs in `ci:local` and CI. REQ-SCH-006, REQ-SCH-007.
- `handoff ask --change <c> "<text>"` gives the question to the active change `<c>`. The key or the full folder name works. An unknown change exits 2. `specctx next` then returns `ask` with `human: true` for that change until `handoff resolve` runs. The plan stop of `specctx-run` now holds in the engine. REQ-LOOP-005.

### Changed

- The `fix` reason of `specctx next` names the last line of the Verify tail that starts with `fail:` or `FAIL`. With no such line it names the last non-empty line. It used to name the first line. REQ-LOOP-006.
- `specctx-run` takes the change name of `plan` from the request in kebab case. It reads requirements with `specctx bundle` or `specctx query`, never `openspec show`. The plan stop runs `specctx handoff ask --change <c>`. `archive` runs the steps under `operations.archive.guidance`, then the command in the `command` field. It no longer names `openspec-archive-change`. The skill names `npx -y @fission-ai/openspec@latest` when `[gate] openspec` is absent. REQ-SKL-001, REQ-SKL-003.
- `stats` debt also counts `task-without-verify` and `weak-verify`, in the total and in each change row. REQ-STAT-004.
- ADR-002 lists the capability code `LOOP` with the path `loop`.
- `status` always ends with one line `next: <command>`. The command is the `command` field of `specctx next`, so the two commands never disagree. A decision with no command prints `next: none`. That covers no active change, every task done, and a failed OpenSpec command. With an active change `status` now runs the OpenSpec status command once, like `next`. REQ-CLI-007.
- The `stale-evidence` hint reads `Run specctx task reopen <task> <why>, then specctx task done <task>.` A check finding can carry its own hint. The `retitle-needs-renamed` hint now prints the RENAMED block with the main header as `FROM` and the delta header as `TO`. Each keeps the bare or bracketed form of its file. The other rules and `check --json` keep their output. REQ-CHK-006.
- `specctx-run` runs `specctx gate --strict` at the plan step, so the spec-length check runs before the plan stop. It names `specctx id new --count <n>`. At the archive stop it runs `specctx handoff ask --change <c> "archive <c>?"`. After the approval it runs the archive steps. `repair` runs the command in the `command` field. REQ-SKL-004.
- `operations.archive.guidance` in `openspec/config.yaml` of this repository lists every step that runs before an archive: `stats --write`, the README `## Measured` total row, the README `Archived:` line, `## Unreleased` in `CHANGELOG.md`, `docs/verification/<NNN>.md`, and `bun run ci:local`. The `specctx-run` skill runs them. REQ-GOV-009.

## 0.2.0

### Added

- `specctx next [--json] [--change <c>]`. One read command names the next action of the loop from the files on disk. The `action` is one of `plan`, `cite`, `start`, `work`, `fix`, `repair`, `gate`, `archive`, `ask`, `stop`. The object has nine sorted keys: `action`, `attempt`, `change`, `command`, `human`, `max_attempts`, `reason`, `state`, `task`. The human form prints `action:` first and ends with `next: <command>`. Planning state comes from `<openspec> status --change <c> --json`, with the command from `[gate] openspec` or `SPECCTX_OPENSPEC`. ADR-006 item 2.
- `task done` on a failed Verify writes `.ctx/evidence/<c>/<t>.fail-<n>.json` with `at`, `attempt`, `stderr_tail`, `task`, `verify`. The attempt counts the fail files since `task start`, and a resolved question for the task resets it. At `[loop] max_attempts` it appends a question to `.ctx/questions.json` and prints `blocked: question <k> written. Run specctx handoff resolve <k> "<answer>" to continue.` `check`, `stats`, and `handoff` skip fail files. ADR-006 item 4.
- The scan reads a requirement or scenario ID in square brackets too: `### Requirement: [REQ-UA-001] Session timeout`. That is the form of upstream OpenSpec PR #1979. Both forms give the same ID and title, and a delta in one form matches a main entry in the other. A bracket without a spec-ctx ID, such as `[AUTH-3]`, still gives `missing-id`. REQ-IDX-006.
- `spec-ctx.toml` gets `[ids] brackets`, a boolean with the default false. When it is true, `adopt` and `id new REQ` or `id new SCN` write the bracketed form. `adopt` never rewrites a header that has an ID in either form. `id new --for` accepts both forms. `init` writes the key with a comment. REQ-ADOPT-010, REQ-IDS-004.
- `retitle-needs-renamed` reads bracketed RENAMED lines. Its hint says to write each ID as its header writes it.
- `spec-ctx.toml` gets `[loop] max_attempts` (an integer of 1 or more, default 3) and `[loop] archive` (`"ask"` or `"auto"`, default `"ask"`). `init` writes both with comments.

### Changed

- `spec-ctx.toml` gets `[gate] openspec`, the command that `gate` runs for `openspec validate`. The default is `npx -y @fission-ai/openspec@latest`. Set it to `openspec` for a global install or a fork of OpenSpec. The env var `SPECCTX_OPENSPEC` still overrides it for one run. `init` writes the key with a comment.
- `init --schema` and `init --all` print one `templates:` line before `next:`. It names `openspec/templates/spec-driven-ids/` and the two files that hold the ID placeholders.
- The README fresh path shows `openspec init --tools <tool>`, so the command runs without a prompt, and names `--no-animation` for clean logs. The existing path names `[gate] openspec`.
- `task done <t> --manual` exits 2 when the task line has a Verify code span. The message names `specctx task done <t>`. A manual note stays allowed only for a task with no Verify command.
- `task done <t>` on a `[x]` task with no evidence file runs the Verify command. Exit 0 writes the evidence and keeps the box. A failure leaves the box as it is, so `check --strict` keeps its `done-without-evidence` finding. The exit 2 with `task <t> is done` stays only when evidence exists.
- `task start` writes `verify` into `.ctx/current.json`. `task done <t>` exits 2 when the Verify command on the task line differs from that value, and names `specctx task start <t>` as the fix.

- `gate` gets a `baseline` step after `check`. It reads `.ctx/baseline.json` at the merge base of `HEAD` and `[gate] base` (default `origin/main`) and fails on a new entry or a risen lint count with `baseline: fail, <n> new entr(y|ies)`. A commit whose subject starts with `baseline:` passes the step. Without git, a merge base, or the file at the merge base the step prints `baseline: skipped (<reason>)`. The env var `SPECCTX_BASELINE_SUBJECT` replaces the subject for tests. The `specs` job of this repository checks out with `fetch-depth: 0`.
- `check` gets the hard rule `retitle-needs-renamed`. It fires on a MODIFIED or REMOVED header of an active change whose ID exists in main with another title. The delta must lack a RENAMED pair whose TO line carries the new header. The finding line reads `<file>:<line>  retitle-needs-renamed  <ID>  "<old>" -> "<new>"`, and `--json` adds a `detail` field. The hint prints the RENAMED block to paste. Upstream OpenSpec matches delta headers by text and refuses such a header at archive. ADR-006 item 7.
- `check` reads the first ID of a row in `decisions/retired-ids.md` as the retired one, also when that ID is a scenario. Before, a retired scenario row whose reason named an ADR made that ADR a `reused-id` finding.

- One skill, `specctx-run`. It runs `specctx next --json`, acts on the action, runs `specctx handoff write`, and repeats until `stop` or a human stop. It names the exact commands for `plan`, `cite`, `start`, `work`, `fix`, `repair`, `gate`, `archive`, `ask`, and `stop`. It calls the upstream `openspec-propose` and `openspec-archive-change` skills by name and never `/opsx:apply`. `specctx-bootstrap`, `specctx-next`, and `specctx-done` are six line aliases for one release. `init --skills` installs all four folders. ADR-006 item 3.
- `init --schema` installs only the four templates with ID placeholders, into `openspec/templates/spec-driven-ids/`, and merges the config fragment. It no longer installs a schema folder and no longer writes `schema: spec-driven-ids`. The project keeps the stock `spec-driven` schema. A config that still says `schema: spec-driven-ids` gets a note and keeps its line. The `apply` guidance now says: close each task only with `specctx task done <id>`, never edit a checkbox, never run `/opsx:apply`, run the `specctx-run` skill. A new rule names the templates path. ADR-006 item 8.
- `openspec/config.yaml` of this repository says `schema: spec-driven`, so upstream `openspec status` and `openspec instructions` resolve the schema again.

### Removed

- `schemas/spec-driven-ids/schema.yaml`, the 301 line copy of the upstream `spec-driven` schema. REQ-SCH-001 is removed. The text `mark complete as you go` is gone with it.
- `task backfill` and REQ-TASK-006. The baseline rule `done-without-evidence` records every ticked task without evidence, so `baseline write` covers legacy tasks on day one. ADR-006 item 11.
- The default of `[gate] markdown` is `[]`. A project without the key lints no markdown in `gate`. `init` writes `markdown = []` with a comment that names the globs to set. This repository passes `--markdown` in CI.
- `init` pins OpenSpec. It runs `npx -y @fission-ai/openspec@latest --version` once and writes `openspec = "npx -y @fission-ai/openspec@<version>"`. When the command fails or takes over 60 seconds, it writes `@latest` and prints `note: could not read the OpenSpec version. [gate] openspec uses @latest.` The env var `SPECCTX_OPENSPEC` at init time is written as it is.
- `init --schema` merges the `rules` and `operations` items of the fragment into an existing key, item by item. An item that exists is not added twice. The output line is `merged openspec/config.yaml rules (<n> added)`.
- `init` writes four `.gitignore` lines: `.ctx/index.json`, `adopt-report.md`, `.ctx/current.json`, `.ctx/gate-log.jsonl`.
- Open questions live in `.ctx/questions.json`, a sorted JSON list of `{n, asked_at, task, text, status, answer?, resolved_at?}`. `handoff ask` appends and prints the `n`. `handoff resolve <n> <answer>` resolves question `n`. `handoff write` and `status` read the file. `handoff.md` renders each question as `Q<n> <text> (task <task>, <date>)` and shows the last 10 resolved entries with one line `and <n> more in .ctx/questions.json`. The first `handoff write` on an old `handoff.md` migrates its questions once and prints `migrated <n> question(s) to .ctx/questions.json`.
- The path tests run on upstream `@fission-ai/openspec@latest` with no fork. `tests/paths/fresh.sh` creates a change with `openspec new change`, writes the artifacts from the templates, closes both tasks, and ends with `gate --strict` exit 0 with no config edit after `init --all`. `tests/paths/rules-only.sh` shows that the `rules` of `openspec/config.yaml` reach the instructions of the stock `spec-driven` schema.
- `docs/getting-started.md` walks the fresh path on upstream OpenSpec for a developer who knows OpenSpec. The README links it. The README existing path reads `init --all`, `adopt --dry-run`, `adopt`, `baseline write`, `gate --strict`.

## 0.1.2

### Changed

- `init` never replaces `spec-ctx.toml` and never exits 2 because a file exists. Without `--force`, it keeps each file with other content and lists it as `kept <file> (other content)`. The `next:` line then names the same command with `--force`.
- `init --schema` repairs the config of a project that already has `spec-ctx.toml`. It needs no `--force`.
- `check` reports no `missing-id` for a header inside an archived change. `adopt` never writes IDs there.
- `baseline write` also records the `missing-id` findings of active changes, as `missing-id <file> <title>`. The existing path then ends with `gate --strict` exit 0 on a project with archived changes or a delta header that matches no main requirement. Found on a fork of OpenSpec, see `docs/dogfood/openspec.md`.
- `task start` prints one hint line when the task cites no REQ. It names `specctx query --change <change> --kind req` and the citation to add.
- `query --kind` accepts the kind in any case. `--kind REQ` and `--kind req` return the same entries.
- `baseline write` records the hard lint findings per file and rule as `lint <file> <rule> <count>`. `gate` fails the lint step only when a count rises above its line. It prints one summary line and cuts the detail at 50 lines (`--json` keeps every line). `baseline prune` lowers and drops the lines. `spec-ctx.toml` gets `[gate] markdown`, the globs the gate lints. `--markdown` still overrides it.
- `task backfill` writes evidence only for ticked tasks of active changes. Archived changes stay untouched. On a fork of OpenSpec it wrote 1,351 files for the archive before.
- `init` adds `.ctx/index.json` and `adopt-report.md` to `.gitignore` under a `# spec-ctx` comment when they are absent, and creates the file when it is missing. It prints `wrote .gitignore (2 lines)` or `kept .gitignore`. When `.gitignore` ignores `.claude/` and `init` writes skills there, it prints one note that names the tracked copies under `.agents/skills/`.
- `init` writes `tests = ["test/**"]` when `test/` exists and `tests/` does not, and `code = ["lib/**"]` when `lib/` exists and `src/` does not.
- `adopt --dry-run` ends with `exit 1: <n> headers need an ID. Next: specctx adopt`. The exit code stays 1.
- `query --change <name>` with no term lists every canonical entry of that change. `--kind` still filters. Without `--change`, no term stays a usage error. The hint of `task start` names this call.

## 0.1.1

### Added

- `--help` on every command prints help for that command.
- `check` prints a summary with a hint for each kind of finding.
- The engine detects the project root and its OpenSpec layout.
- Commands end with a `next:` line that names the next step.
- Output has color on a TTY. Set `NO_COLOR` to turn it off.
- `task start` ends with a footer that gives the bundle size.
- `gate` writes its own log.
- `init --schema` repairs config items that YAML reads as mappings. The repair quotes each `rules` and `operations` item.
- The `spec-driven-ids` schema has a README with a copy install path.

### Changed

- A change folder with a kebab-case name, such as `013-schema-catalog`, gets a change key.
- `caps` can be empty.
- When Verify fails, `task done` prints `Verify failed (exit n). The task stays open.`
- The lint rules match the ste-humanize oracle at commit 60bc25a.

## 0.1.0

First release on npm.
