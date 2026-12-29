# metrics Specification

## Purpose
What the evidence keeps for a measurement, and the benchmark that measures how much of the needed context a task gets.

## Requirements

### Requirement: REQ-STAT-002 Bundle size in the evidence
`task start` SHALL write `bundle_chars` into `.ctx/current.json`. `task done` SHALL copy it into the evidence file.

Refs: REQ-TASK-002, REQ-TASK-004

#### Scenario: SCN-STAT-002-1 Recorded on start
- **WHEN** `task start 005/2.1` prints a bundle of 4,800 characters
- **THEN** `.ctx/current.json` has `bundle_chars: 4800`

#### Scenario: SCN-STAT-002-2 Copied on done
- **WHEN** `task done 005/2.1` passes
- **THEN** the evidence file has `bundle_chars: 4800`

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
