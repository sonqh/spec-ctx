# metrics Specification

## Purpose
What the evidence keeps for a measurement, and the benchmark that measures how much of the needed context a task gets.

## Requirements

### Requirement: REQ-STAT-001 Five metrics
`specctx stats [--change <name>] [--json]` SHALL print `context_ratio`, `evidence_ratio`, `stale_catches`, `cycle_time_median_s`, and `debt` for each change that has evidence and for the project as a whole. Each metric SHALL carry the count of inputs it was computed from. A metric without inputs SHALL print `n/a`, never zero.

#### Scenario: SCN-STAT-001-1 Table
- **WHEN** `stats` runs on this repository
- **THEN** stdout has one row per change with evidence plus a `total` row, and five metric columns

#### Scenario: SCN-STAT-001-2 No inputs
- **WHEN** a change has evidence but no `bundle_chars` in any evidence file
- **THEN** its `context_ratio` prints `n/a`

### Requirement: REQ-STAT-002 Context ratio
`task start` SHALL write `bundle_chars` into `.ctx/current.json`. `task done` SHALL copy it into the evidence file. `context_ratio` SHALL be the mean of `bundle_chars / spec_chars` over tasks that have it, where `spec_chars` is the total canonical req, scn, and decision text in the index at `stats` time.

Refs: REQ-TASK-002, REQ-TASK-004

#### Scenario: SCN-STAT-002-1 Recorded on start
- **WHEN** `task start 005/2.1` prints a bundle of 4,800 characters
- **THEN** `.ctx/current.json` has `bundle_chars: 4800`

#### Scenario: SCN-STAT-002-2 Copied on done
- **WHEN** `task done 005/2.1` passes
- **THEN** the evidence file has `bundle_chars: 4800`

### Requirement: REQ-STAT-003 Evidence and stale catches
`evidence_ratio` SHALL be command evidence divided by all evidence for the change. `stale_catches` SHALL be the count of reopens whose `reason` contains `stale`. It is deprecated: `task reverify` reopens no task. A reopen is an entry of `reopens` in a live evidence file, or a `.reopened-*.json` file. A task whose reopen waits in a local record counts all its reopens after the next close. Both SHALL list the task IDs behind them in `--json`.

Refs: REQ-TASK-005, REQ-CHK-003, ADR-015

#### Scenario: SCN-STAT-003-1 Ratio
- **WHEN** a change has 9 command and 1 manual evidence files
- **THEN** `evidence_ratio` is `0.90 (9/10)`

#### Scenario: SCN-STAT-003-2 Stale count
- **WHEN** a change has two reopen files with reason `stale-evidence ...` and one with reason `spec changed`
- **THEN** `stale_catches` is 2

#### Scenario: SCN-STAT-003-3 Reopens in the evidence
- **WHEN** a change has one reopen file with reason `stale-evidence a` and a live evidence file whose `reopens` holds `stale-evidence b` and `spec changed`
- **THEN** `stale_catches` is `2 (of 3 reopens)`

### Requirement: REQ-STAT-004 Cycle time and debt
`cycle_time_median_s` SHALL be the median of evidence `at` minus the `started_at` that `task start` wrote, over tasks with both. `debt` SHALL be the count of baseline entries plus the current `uncovered`, `scenario-untested`, `done-without-evidence`, `manual-evidence`, `task-without-verify`, and `weak-verify` findings not in the baseline.

Refs: REQ-ADOPT-005

#### Scenario: SCN-STAT-004-1 Median
- **WHEN** three tasks took 120, 300, and 900 seconds
- **THEN** `cycle_time_median_s` is 300

#### Scenario: SCN-STAT-004-2 Debt
- **WHEN** the baseline has 19 entries and strict check finds 2 new `uncovered`
- **THEN** `debt` is 21

#### Scenario: SCN-STAT-004-3 Verify debt
- **WHEN** the baseline is empty and strict check finds one `task-without-verify` and one `weak-verify` on tasks of change `002-ids`
- **THEN** the total `debt` is 2 and the `debt` of the `002-ids` row is 2

### Requirement: REQ-STAT-005 Gate log and series
`specctx gate` SHALL append one JSON line to `.ctx/gate-log.jsonl` per run: `at`, `ok`, `failed_step` (or null), `duration_s`, `steps`, `strict`. `scripts/ci-local.sh` SHALL not append a second line. `stats` SHALL print `gate_runs`, `gate_pass_rate`, and `gate_failures_caught` from the last 100 lines, and a footer that defines `context_ratio`. `stats --write` SHALL save the table as `docs/metrics/<YYYY-MM-DD>.md` with the UTC date. A file of the same day follows REQ-STAT-009.

Refs: REQ-CHK-003

#### Scenario: SCN-STAT-005-1 Log line
- **WHEN** `specctx gate` fails at the `lint tells` step
- **THEN** the last log line has `ok: false` and `failed_step: "lint tells"`

#### Scenario: SCN-STAT-005-2 Pass rate
- **WHEN** the log has 8 passing and 2 failing runs
- **THEN** `stats` prints `gate_pass_rate 0.80 (8/10)` and `gate_failures_caught 2`

#### Scenario: SCN-STAT-005-3 Write
- **WHEN** `stats --write` runs twice on one day
- **THEN** exactly one file for that date exists under `docs/metrics/` and both linters pass on it

#### Scenario: SCN-STAT-005-4 One line per run
- **WHEN** `bash scripts/ci-local.sh` runs once and passes
- **THEN** `.ctx/gate-log.jsonl` grows by exactly one line

#### Scenario: SCN-STAT-005-5 Footer
- **WHEN** `stats` runs
- **THEN** the last line is `context_ratio = bundle chars / chars of all specs. Lower is better.`

#### Scenario: SCN-STAT-005-6 UTC date
- **WHEN** `stats --write` runs at `2026-10-24T23:30:00-05:00`
- **THEN** the file is `docs/metrics/2026-10-25.md`, because the UTC date of that time is 25 October

#### Scenario: SCN-STAT-005-7 Strict flag
- **WHEN** `specctx gate` runs, then `specctx gate --strict` runs
- **THEN** the first log line has `strict: false` and the second has `strict: true`

### Requirement: REQ-STAT-006 Recall benchmark
`scripts/recall.mjs` SHALL read a label file and run `context <task>` once per labelled task. It SHALL report recall within the budget, recall by kind, bundle chars, and p95 time to `recall-<date>.md` and `.json`. Only the `-- ` header lines of the text count. It SHALL exit 2 on a wrong commit, an unknown task, or a bad label file. Each report SHALL print the sha256 of each label file.

Refs: ADR-007, ADR-008, REQ-QRY-015

#### Scenario: SCN-STAT-006-1 Recall of a known project
- **WHEN** the script runs on a temp project with a label file whose tasks have known matches and misses
- **THEN** the recall, the recall of each kind, and the misses of each task in the JSON equal the expected values

#### Scenario: SCN-STAT-006-2 Omitted entries are misses
- **WHEN** a labelled entry is cut by the budget, and only the `truncated:` line names it
- **THEN** the script counts it as a miss, and a labelled entry that printed still matches

#### Scenario: SCN-STAT-006-3 Bad input
- **WHEN** the label file has an unknown task, a missing field, a `commit` that is not HEAD, or tasks that the seed does not pick
- **THEN** the script exits 2, names the cause, and writes no report

#### Scenario: SCN-STAT-006-4 Same input, same result
- **WHEN** the script runs twice on the same commit with the same label file
- **THEN** the recall, the misses, and the label sha256 of the two JSON files are equal

#### Scenario: SCN-STAT-006-5 Seeded sample
- **WHEN** `scripts/recall.mjs --sample 3 --seed 7` runs twice on the same project
- **THEN** it prints the same three task IDs both times, and another seed can print others

### Requirement: REQ-STAT-007 Card only matches
The recall report SHALL count, for each repo and each kind, the matched labels whose header line ends with `| body omitted`. It SHALL name the count `card_only`, print it next to the recall, and still count such a label as matched.

Refs: REQ-STAT-006, REQ-QRY-020

#### Scenario: SCN-STAT-007-1 Card only matches
- **WHEN** a labelled requirement prints as a card that ends with `| body omitted`, and a labelled file prints a plain card
- **THEN** both match, and `card_only` for the requirements is 1 and for the code is 0

#### Scenario: SCN-STAT-007-2 No card only matches
- **WHEN** every labelled entry prints with its body
- **THEN** `card_only` is 0 for each kind

### Requirement: REQ-STAT-008 Body recall
The recall report SHALL give `body_recall` for each repo. It is the share of the labelled requirements with a header that has the reason `ref from <task>`, whose card does not end with `| body omitted`. It SHALL give `body_omitted_mean`, the mean count of `body_omitted` IDs for one `context` run, and `truncated_mean`, the same for `omitted`. It SHALL print them next to `recall` and `card_only`, and `n/a` for `body_recall` when no label counts.

Refs: REQ-STAT-006, REQ-STAT-007

#### Scenario: SCN-STAT-008-1 Share of cited bodies
- **WHEN** a task cites 4 labelled requirements and 3 of their cards do not end with `| body omitted`
- **THEN** `body_recall` is 0.75 and the counts are 3 of 4

#### Scenario: SCN-STAT-008-2 Uncited labels
- **WHEN** a labelled requirement prints only as a delta card, or no labelled requirement has a `ref from` header
- **THEN** that label adds nothing to `body_recall`, and the figure is `n/a` when no label counts

#### Scenario: SCN-STAT-008-3 Omitted IDs per run
- **WHEN** two runs of `context` print 1 and 3 IDs in `body_omitted` and 0 and 2 IDs in `omitted`
- **THEN** `body_omitted_mean` is 2 and `truncated_mean` is 1

### Requirement: REQ-STAT-009 Write keeps old rows
`stats --write` on a day that has a file SHALL keep each change row of that file and add rows only for changes it lacks. It SHALL read the spec text size from that file and use it for the new rows and the total row. It SHALL replace the three gate rows together when the log holds at least as many runs as the file, else keep all three. A new day writes a new file.

Refs: REQ-STAT-005

#### Scenario: SCN-STAT-009-1 Old rows stay
- **WHEN** `stats --write` ran, a stored change row got a hand edit, a change gained evidence, and `stats --write` ran again on the same day
- **THEN** the edited row stays, the new change has a row, and the total row counts both

#### Scenario: SCN-STAT-009-2 Short gate log
- **WHEN** the file reports `gate_runs` 49 and the gate log now holds 28 lines
- **THEN** the file still reports 49 runs, 0.69 pass rate, and 15 failures

#### Scenario: SCN-STAT-009-3 New day
- **WHEN** `stats --write` runs on a day with no file
- **THEN** it writes a new file with every row computed from the evidence

#### Scenario: SCN-STAT-009-4 Same bytes
- **WHEN** `stats --write` runs twice on one day with no change between the runs
- **THEN** the two files are byte for byte equal, and the spec text sentence matches the size the rows used

### Requirement: REQ-STAT-010 Write sets the README total row
`stats --write` SHALL set the newest file path and the `| total |` row under `## Measured` in `README.md` to those of the file it wrote. It SHALL edit only when `## Measured`, a line that starts `The newest file is`, and a `| total |` row all exist. It SHALL not create a README.

Refs: REQ-STAT-005, REQ-GOV-006

#### Scenario: SCN-STAT-010-1 Total row set
- **WHEN** `README.md` has `## Measured`, a line `The newest file is` with a path, and a `| total |` row, and `stats --write` runs
- **THEN** the path and the total row match the new file and the other lines stay

#### Scenario: SCN-STAT-010-2 No section
- **WHEN** `README.md` has no `## Measured`, or no `README.md` exists, and `stats --write` runs
- **THEN** the README stays as it was or stays absent

#### Scenario: SCN-STAT-010-3 Anchors and rerun
- **WHEN** `README.md` has `## Measured` and a `| total |` row but no `The newest file is` line, or a second `stats --write` runs on the same day
- **THEN** the first README stays as it was and the second run changes no byte

### Requirement: REQ-STAT-011 External label rule
`scripts/recall-labels.mjs` SHALL derive the labels of a task from its task text and the delta of its change. A requirement label is a requirement that the text names. It is also a delta requirement under ADDED, MODIFIED, or RENAMED whose folded header text equals one main requirement of the same capability folder. A file label is a path that the text names, that exists, and that the scan globs make code or tests. It SHALL read no tag, evidence, index path, or commit.

Refs: ADR-014, REQ-STAT-006

#### Scenario: SCN-STAT-011-1 Labels from text and delta
- **WHEN** a task names `src/a.ts` and a missing file. Its delta has an ADDED, a MODIFIED, and a REMOVED requirement that match main requirements by header text
- **THEN** the labels hold `src/a.ts`, the ADDED and MODIFIED requirements, and no REMOVED requirement
- **AND** a delta header that equals one main header in another capability and none in its own gives no label

#### Scenario: SCN-STAT-011-2 No tag, evidence, or commit
- **WHEN** a requirement carries a code tag and an evidence file, and no task text or delta names it
- **THEN** it is not a label of the task

### Requirement: REQ-STAT-012 Reproducible external labels
`scripts/recall-external.mjs --generate` SHALL write the label file of one root from a seed, with the count of delta headers and named paths that gave no label. `--check` SHALL generate the file again and exit 2 when the tasks, labels, or IDs differ or the root is not at the `commit`. It SHALL ignore the `tool` field.

Refs: ADR-014, REQ-STAT-006

#### Scenario: SCN-STAT-012-1 Generate twice
- **WHEN** `--generate` runs twice on one root with one seed
- **THEN** the two files are byte equal and name the dropped headers and paths by count

#### Scenario: SCN-STAT-012-2 Edited label
- **WHEN** someone edits one label of a committed file by hand, or the root is at another commit
- **THEN** `--check` exits 2, names the cause, and writes no report

### Requirement: REQ-STAT-013 Archived text candidates
`scripts/recall.mjs` SHALL accept the `candidates` value `archived-text`. A candidate is a done task of an archived change that has at least one label by REQ-STAT-011. The pick SHALL read no git history. A label file with this value SHALL name a `commit`.

Refs: ADR-014, REQ-STAT-006

#### Scenario: SCN-STAT-013-1 Candidates by text
- **WHEN** a shallow clone holds done archived tasks with labels and without labels
- **THEN** `--sample` lists only the tasks with at least one label and exits 0

#### Scenario: SCN-STAT-013-2 Missing commit
- **WHEN** a label file sets `candidates` to `archived-text` and sets no `commit`
- **THEN** `--check-schema` exits 2 and names the field `commit`

### Requirement: REQ-STAT-014 External setup and runner
`scripts/recall-external.mjs --prepare` SHALL write the `scan` of the label file into `spec-ctx.toml`, run `adopt`, and build the index. Two copies of one commit SHALL get the same headers. `scripts/recall-external.sh` SHALL clone each pinned repo into a temp dir, prepare it, check the labels, and run `recall.mjs`.

Refs: ADR-014, REQ-STAT-006

#### Scenario: SCN-STAT-014-1 Same headers on two copies
- **WHEN** `--prepare` runs on two copies of one fixture commit in two temp dirs
- **THEN** the requirement headers of both trees are equal

### Requirement: REQ-STAT-015 External report
`scripts/recall.mjs` SHALL print the median labels per task next to recall. For a label file with `target`, it SHALL print the gap to the target for the requirements and, without `named by` cards, for code and tests. It SHALL print `not met` when a figure is below the target. For `archived-text` it SHALL say the sample holds archived tasks only.

Refs: ADR-014, REQ-STAT-006

#### Scenario: SCN-STAT-015-1 Gap and archived note
- **WHEN** a report runs on a label file with `target` 0.9 and `archived-text`, and the delta cards give requirement recall 1.0 while `recall_without_delta` is 0.2
- **THEN** the markdown holds the median labels per task, the requirement gap -0.10 with no `not met`, `recall_without_delta` below the target, and the archived tasks only note

### Requirement: REQ-STAT-016 Delta share
`scripts/recall.mjs` SHALL report `recall_without_delta`. A match counts there only when one header of the label has a reason that does not start with `delta of` or `delta in`. The text report SHALL show it with the share of the matches that depend on a delta. It SHALL also give the matches by `delta of` and by `delta in` as two counts. This holds for each repo and each kind. The label rule of REQ-STAT-011 stays unchanged.

Refs: REQ-STAT-011, REQ-STAT-015

#### Scenario: SCN-STAT-016-1 Match only by a delta
- **WHEN** a requirement label prints only with a reason that starts with `delta of` or `delta in`, and another prints with `ref from <task>`
- **THEN** `recall` counts both, and `recall_without_delta` counts only the second

#### Scenario: SCN-STAT-016-2 Share in the report
- **WHEN** the script writes the report
- **THEN** the JSON holds `recall_without_delta` and its counts for each repo and kind, and the two counts for `delta of` and `delta in`
- **AND** the text names the share of matches that depend on a delta

### Requirement: REQ-STAT-017 Query time
`scripts/recall.mjs` SHALL time `specctx query` for each labelled task. The words are the first four words of five or more letters of the task line in the index. The report SHALL print `query_p95_ms` beside `p95_ms`, with the same runs and the same method. It SHALL also report `query_recall_at_10`, the share of the requirement labels that the first 10 lines of `query <words> --kind req` show.

Refs: REQ-STAT-006, REQ-QRY-001

#### Scenario: SCN-STAT-017-1 Query p95
- **WHEN** the script writes the report for a repo with labelled tasks
- **THEN** each repo holds `query_p95_ms` as a number, the text table shows it, and the words come from the task line

#### Scenario: SCN-STAT-017-2 Query recall at 10
- **WHEN** the script writes the report for a repo whose tasks have requirement labels
- **THEN** each repo holds `query_recall_at_10` between 0 and 1, from the same four words as `query_p95_ms`, and null when no task has a requirement label

### Requirement: REQ-STAT-018 Labelled body loss
The recall report SHALL give `labelled_body_lost` for each repo and for each task. It counts the labelled requirements that have a header in `context <task>` where every such header ends with `| body omitted`. It SHALL give `labelled_body_lost_mean`, the mean for one task. Each one stands for a `bundle <ID>` call. A label with no header adds nothing.

Refs: REQ-STAT-008, ADR-010

#### Scenario: SCN-STAT-018-1 Count
- **WHEN** a task labels 3 requirements, and `context` prints one with a body, one with a card that ends with `| body omitted`, and no header for the third
- **THEN** `labelled_body_lost` is 1 for that task

#### Scenario: SCN-STAT-018-2 Mean
- **WHEN** two tasks have `labelled_body_lost` of 1 and 3
- **THEN** `labelled_body_lost_mean` is 2

### Requirement: REQ-STAT-019 Body budget by reason
The recall report SHALL give `bodies_by_reason` for each repo. For the classes `ref`, `delta`, and `other` it counts the headers that printed a body and the headers that lost it, summed over the tasks. A reason `ref from` is `ref`. A reason `delta of` or `delta in` is `delta`. Every other header is `other`.

Refs: REQ-STAT-016, REQ-STAT-018

#### Scenario: SCN-STAT-019-1 Classes
- **WHEN** a run prints a `ref from` header with a body, a `delta of` header that ends with `| body omitted`, and a code header with a body
- **THEN** `ref` has 1 printed and 0 lost, `delta` has 0 printed and 1 lost, and `other` has 1 printed and 0 lost

#### Scenario: SCN-STAT-019-2 Markdown
- **WHEN** the report writes its Markdown
- **THEN** it prints the three classes next to `labelled_body_lost`

### Requirement: REQ-STAT-021 External recall with no adopt
`scripts/recall-external.sh` SHALL also run `context` on each labelled task in a copy of each clone that has no config and no IDs. It SHALL print how many labelled requirements have a card. It SHALL exit 1 when a repository has less than 95 percent, or when `git status` lists a file after the runs. `--only <name>` SHALL pick one repository.

Refs: ADR-016, REQ-STAT-014, REQ-QRY-042

#### Scenario: SCN-STAT-021-1 Count and clean tree
- **WHEN** the measure runs on an untouched copy of the fixture with a label file
- **THEN** it prints the count of labelled requirements with a card, exits 0, and git lists no change in the copy

#### Scenario: SCN-STAT-021-2 Under the target
- **WHEN** a label names a requirement that `context` does not print for its task
- **THEN** it exits 1 and names the task and the requirement
