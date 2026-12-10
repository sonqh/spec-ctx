## Context

ADR-010 item 3.6 asks for a query log in the journal of ADR-009. ADR-010 decision 1 names the measure: the `bundle <ID>` calls after one `context`. The journal holds no ID today (REQ-JRN-001). `report` is the only reader (REQ-JRN-005). The 087 record found bundle flooding on the external repos. It promised that this change reports the follow-up calls first.

Facts that bind the design:

- `context` already computes `body_omitted` in `src/graph/bundle.ts`. `BundleResult.blocks` lists the printed blocks.
- `task start` prints the same bundle for the loop. An agent in the loop reads `context` through it.
- `appendRun` writes one line from a sink. `main()` only fills the sink (057/D1).
- The line cap is 4 KB and `readLines` accepts `v: 1` only.
- `scripts/recall.mjs` already gives `body_omitted_mean` and `cited_body_lost`. Both count cited requirements, and the external labels are mostly not cited.

## Decisions

- D1 The schema. `v` stays 1. The line gets one optional key `q`. A reader that ignores unknown keys reads new lines, and the new `report` reads old lines. A bump to `v: 2` would make an older `report` skip every new line. This extends ADR-009 and creates no ADR. Refs: REQ-JRN-001, REQ-JRN-009.
- D2 The sources. `context`, `task start`, and `bundle` fill `q` through `note()`. `task start` counts as a `context` source because it prints `context <task>`. `src/journal/query.ts` builds `q` from the `ids` map and the `BundleResult`. `q.n.body` is the printed blocks minus `body_omitted`, as a count. The change records no `body` list, because nothing reads it. `buildQuery` takes the `ids` map that the `context` case already holds, so there is no second `canon(entries)` and no second index load. The `bundle` ask and the `--block` early return use the same builder. A run with a non-zero exit adds no `q`. The build and the `note` call sit in a `try` block, so a throw never changes a run. No other command reads the journal, so the read rule of REQ-JRN-005 holds. Refs: REQ-JRN-009, REQ-JRN-012.
- D3 Privacy. Lists keep the kinds `req`, `scn`, and `adr`. A task ID is `<change>/<n>` and a decision ID is `<change>/D<n>`, so both carry the change folder name. A stranger's repo can name a change after a feature. A code or test entry ID is a path. A path input or change name is not an ID. Counts in `q.n` cover every kind. ADR-010 item 3.6 allows IDs in the journal and so supersedes the no-ID clause of ADR-009. `docs/reference.md` says so. Refs: REQ-JRN-011.
- D4 The line cap. The limits are 32 asked IDs and 48 omit IDs, about 1.7 KB at the worst. Over the cap the writer drops `omit`, then `ask`, and sets `q.cut`. The order keeps what the measure needs most. `err` is out of the ladder, because only exit 3 writes it. Refs: REQ-JRN-010.
- D5 The follow-up window. The source is the latest earlier `context` or `task start` line with `q.n.omit`, even when it is 0. A `bundle` line is a follow-up when 0 to 30 minutes follow that source. A negative gap, from clock skew, counts nothing. Each asked ID in the source's omit list counts once per source across all `bundle` lines. The rule uses file order and `at` only, so `report` stays a pure function of the files and writes need no read. It matches the loop: one `context`, then a `bundle` for each lost ID. The next `context` line closes the window, so a later call belongs to the later run. The 30 minutes stop a call a day later from joining an old run. Rejected: the current task, because `bundle <REQ>` has no task and the sink would have to read `.ctx/current.json`. Rejected: the next N runs, because the count of other commands in between is noise. The denominator of the per-run figure is the number of source lines of that cmd. A cut line undercounts, and the report says how many lines were cut. Refs: REQ-JRN-014.
- D6 The report. `## Query log` lists the 10 IDs that lost their body most often. Then it gives the runs, the mean omitted count with one decimal, the follow-ups, and the follow-ups per run. It splits `context` from `task start`, so "after one `context`" stays clean. Ties sort by code point of the ID, not by locale. A figure with no run is `n/a`. `readLines` checks each list item against the ID grammar and drops the rest, because the text goes to a public issue. Refs: REQ-JRN-013, REQ-JRN-016.
- D7 The bench proxy. No agent runs on the external repos, so `scripts/recall.mjs` counts `labelled_body_lost`: the labelled requirements whose every header ends with `| body omitted`. Each is a `bundle <ID>` that an agent needs. It reports the figure beside the 087 figures in `recall-external` output. Task 1.1 records the before figures from `main` first. Refs: REQ-STAT-018.
- D8 The reason classes. `bodies_by_reason` counts printed and lost bodies for `ref`, `delta`, and `other`. It answers the 087 question: do `delta of` cards take body budget from code, test, and decision cards. It measures and changes no output. Refs: REQ-STAT-019.
- D9 Flooding stays unfixed. This change does not do the reorder that the 087 record promised, `delta of` cards after the other depth-1 cards. Both the reorder and a cap on delta bodies change `context` output and the goldens. If `bodies_by_reason` shows a need, task 6.1 names the reorder as the next change. Refs: ADR-010.

## Risks / Trade-offs

- The journal now holds IDs. A user who files `report` shares them. The user reviews the text before filing, as ADR-009 says, and the section lists only IDs and counts.
- Tasks 1.1, 5.1, and 6.1 run no test file of their own, so their Verify is not evidence for every REQ they cite. 6.1 runs `tests/stat/recall-088.test.ts`. The citations in 1.1 and 5.1 stay as context for the figures and the docs.
- The follow-up count is a proxy. An agent may read a body with `bundle` for another reason. The report names the rule so a reader can judge it.
- `task start` and `context` both feed the window. A loop run counts each `task start` once.
- A line cut at the cap undercounts. The count of cut lines shows how large the error is.
- Rotation at 256 KB drops old lines. A window across the rotation point reads `runs.1.jsonl` first, and a line lost to rotation is lost.
