# Design

## Context

- Change 054 built `scripts/recall.mjs`, `scripts/recall.sh`, and two label files. Its design D1 to D10 stay in force. The external fixture there is a repo that the owner shaped.
- ADR-014 order of work item 5 asks for 20 labelled tasks on 2 or 3 public OpenSpec repos that the owner does not own. Labels come from the task text and the delta.
- The planning probe cloned 5 candidate repos at the pins below and ran `init` and `adopt` on copies. Findings:
  - `adopt` writes IDs into main specs and active deltas. It leaves archived deltas alone. The three chosen repos have no active change, so every task is an archived task.
  - `context <archived-task>` on an adopted repo prints the task card and the files that the text names. It prints no requirement. Example: `close-acp-model-routing/1.1` on interlock gave 2 entries in 903 characters. The index holds no entry for an archived delta requirement.
  - The default `spec-ctx.toml` scans `src/**` and `tests/**`. Interlock keeps code in `lib/` and tests in `test/`. A `[scan]` table that sets only some keys turns the other scans off, and `ignore` applies to the spec scan too. A setup step must write the whole `[scan]` table.
  - Two `adopt` runs on two copies of one commit gave trees that `diff -r` calls equal on all 5 repos, apart from `.ctx/` and `.git`.

## Decisions

- D1 Repos. Three: `renzrollon/interlock` at `970e55c484dc2bd0f0ccc30330f353c708211212`, `spekhq/spek` at `c09d10f12b16cfdc7896d62f76fcec5637a061bb`, and `Fioooooooo/FylloCode` at `4e0c22592250888df86b5341a3592a8e1cdeba4d`. All three carry an MIT LICENSE file and none belongs to the owner. The pin is the frozen state, as in 054/D4. Refs: ADR-014
- D2 Why these. The numbers come from the probe with the globs of D4. A task counts when it names an existing code or test file. It also counts when its delta resolves to a main requirement.

  | Repo | Done archived tasks | Name a code or test file | Resolve a requirement | Code |
  | --- | --- | --- | --- | --- |
  | interlock | 1535 | 844 | 1528 | JavaScript, `test/` |
  | spek | 1797 | 189 | 1738 | TypeScript monorepo |
  | FylloCode | 1514 | 810 | 1454 | TypeScript and Vue, `test/` |
  | gitguardex | 2112 | 36 | 1872 | JavaScript |
  | esp32-android-agent | 174 | 0 | 127 | Python and C |

  gitguardex and esp32 stay out, because their tasks name almost no file and a code recall would rest on a handful of labels. `tumf/conflux` stays out, because it has no license and `adopt` refuses a duplicate header there. spek keeps its place for its 56 specs and its TypeScript monorepo, with the low file count named as a limit. Refs: ADR-014
- D3 Label rule, in `scripts/recall-labels.mjs`. For one archived task:
  - Requirements are the requirement IDs that the task line names, and the delta requirements of its change under ADDED, MODIFIED, and RENAMED (the new name). A delta requirement resolves to a main requirement in one case. Its folded header text equals the folded text of exactly one main requirement header in the same capability folder, `openspec/specs/<cap>/`. The fold strips the `REQ-XXX-NNN ` prefix that `adopt` writes, applies NFC, applies `toLowerCase()` with no locale, and removes markup and extra spaces. A header that equals one main header in another capability and none in its own gives no label. A delta header that holds an ID keeps that ID. A header with no match or with 2 matches gives no label and adds to a count.
  - REMOVED requirements give no label, because the pinned main spec no longer holds them.
  - Files are the backtick spans of the task line that are paths, with a leading `./` and a trailing `:line` or `#anchor` cut. A path becomes a label when it exists at the pin and the scan globs of D4 make it code or tests. Its kind comes from those globs, as in 054/D1.
  - The rule reads no tag, no evidence, no index `paths` field, and no commit. The index `paths` field is the output that `context` uses to print a `named by` card, so it cannot be the truth. Refs: ADR-014, REQ-STAT-011
- D4 Scan globs. One table for all external repos, stored in each label file as `scan` and written to `spec-ctx.toml` by the setup step. `specs`, `changes`, and `decisions` keep their defaults. `code` is `**/*.ts`, `**/*.tsx`, `**/*.js`, `**/*.mjs`, `**/*.cjs`, `**/*.vue`, and `**/*.py`. `tests` is `**/test/**`, `**/tests/**`, `**/__tests__/**`, `**/*.test.*`, and `**/*.spec.*`. `ignore` is `**/node_modules/**`, `**/dist/**`, and `**/build/**`. The table is the same for each repo, so the lead picks no glob to help a result. Refs: ADR-014, REQ-STAT-014
- D5 Determinism of IDs. The labels do not depend on a hidden ID. The generator reads the IDs after `adopt` on the pinned commit and writes them next to the header text of each requirement. Three guards hold:
  - `adopt` gives the same headers on two copies of one commit. The probe showed it on 5 repos. A test shows it on a fixture in two temp dirs (SCN-STAT-014-1).
  - `--check` runs the setup, resolves the labels again, and compares them with the committed file, apart from `tool` (SCN-STAT-012-2). An ID that moves fails the check with exit 2.
  - Each label file records the spec-ctx version of its run in `tool`. `--check` ignores that field and fails only when the tasks, labels, or IDs differ. A later `adopt` change that renumbers IDs fails `--check`. Then the lead reviews a new label file and a new baseline. The old numbers stay in `docs/metrics/`.

  Refs: ADR-014, REQ-STAT-012, REQ-STAT-014
- D6 Selection. The candidates of `archived-text` are the done tasks of archived changes that have at least one label by D3. The generator sorts them by ID and calls `scripts/recall.mjs --sample 20 --seed <s>` for the pick, so the seeded shuffle of 054/D5 stays the only one. The seed is 85 for each repo. The pick reads no git history, so a shallow clone works. A repo with fewer than 20 candidates fails with exit 2. The label file sets `commit`, as 054/D4 asks for `open`. Refs: ADR-014, REQ-STAT-013
- D7 Files for the label file. `scripts/recall-external.mjs` has three modes. `--generate --root <dir> --repo <name> --seed <n>` writes `bench/recall/external-<name>.json`. `--check` generates again in memory and exits 2 when the tasks, labels, or IDs differ. It ignores `tool`. `--prepare --labels <file> --root <dir>` writes `spec-ctx.toml`, runs `adopt`, and builds the index. The label file keeps the 054/D4 fields and adds `url`, `scan`, `tool`, `target`, `dropped`, and a `note` for each task with the header text of each requirement. The `dropped` field counts the delta headers and paths that gave no label. Refs: ADR-014, REQ-STAT-012
- D8 Runner. `scripts/recall-external.sh` reads `url` and `commit` from the label files in `bench/recall/external-*.json`. It clones each repo into one temp dir, checks out the commit, runs `--prepare` and `--check`, and then runs `scripts/recall.mjs` once with all three label files. It removes the temp dir on exit and never pushes. It is the only part of this change that uses the network, next to the label task 3.1. `scripts/recall.sh` and the two 054 label files stay as they are. Refs: ADR-014, REQ-STAT-014
- D9 Reading the result. The sample holds archived tasks only, so a low requirement recall reflects archived deltas without IDs. It does not describe active tasks. The report says this. The headline is the raw recall for requirements, and `recall_without_named` for code and tests. Raw file recall is secondary, because a file label and a `named by` card both come from the task text. The report gives the median labels per task next to recall. For each headline figure it prints the gap to the 0.9 external target of ADR-008 and ADR-007 item 6. It says `not met` when the figure is below. A label file sets the target in `target`. The report files are `recall-external-<date>.md` and `.json`. Refs: ADR-014, REQ-STAT-015
- D10 No engine change. The change adds scripts, label files, tests, and a report. It edits `scripts/recall.mjs` in three ways. It adds the `archived-text` value. It imports the rule. It prints the report lines of D9. The shallow clone guard stays on the `archived` branch only. The default 054 mode gives the same result on the two existing label files. The error text of `--candidates` keeps the words `archived or open`, so `tests/stat/recall.test.ts` needs no edit. A finding about `context` or `adopt` goes to a later change. This change creates no ADR. Refs: ADR-014

## Findings for later changes

- Archived tasks print no requirement on an adopted repo. Change 086, `context` first touch, falls back to the deltas of the change. Its fallback must also resolve an archived delta header by text, because `adopt` writes no ID there. This benchmark gives it a baseline.
- 086 circularity. If 086 resolves archived delta headers by the same header rule as D3, requirement recall rises by construction, because the labels use that rule. 086 must report the share that comes from the delta separately.
- Backlog: a `[scan]` table that sets only some keys turns the other scans off, and `ignore` applies to the spec scan too.
- `init` writes `src/**` and `tests/**` for a repo that has neither folder, and it does not warn. A stranger gets an empty code and tests scan. This was also a finding of 054.

## Risks / Trade-offs

- The lead writes the rule and reviews the label files at task 3.1. The owner reviews them in the pull request. The seeded pick and the byte check show that no one chose a task or a label by hand. They do not show that the rule is the best rule.
- Delta requirements of one change label every task of that change. A change with 12 requirements gives 12 labels to a task that touches one. The report shows the label counts for each task, so a reader sees the effect. A tighter rule would need hand judgment, and ADR-014 forbids it.
- spek gives few file labels. The report names the counts, and the by kind figures need them.
- 20 tasks for each repo is 60 tasks in all. The proposal states this reading of ADR-014.
- A repo can move or vanish. The pin is a commit, and the runner fails with exit 2 when the clone fails. A fork under another owner would need new labels.
