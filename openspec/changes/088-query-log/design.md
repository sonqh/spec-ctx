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
- D2 The sources. `context`, `task start`, and `bundle` fill `q` through `note()`. `task start` counts as a `context` source because it prints `context <task>`. `src/journal/query.ts` builds `q` from `canon(entries)` and the `BundleResult`. `body` is the printed blocks minus `body_omitted`. No other command reads the journal, so the read rule of REQ-JRN-005 holds. Refs: REQ-JRN-009, REQ-JRN-012.
- D3 Privacy. Lists keep the kinds `req`, `scn`, `adr`, `decision`, and `task`. A code or test entry ID is a path, and a path input or change name is not an ID. Counts in `q.n` cover every kind. ADR-010 item 3.6 allows IDs in the journal and so supersedes the no-ID clause of ADR-009. `docs/reference.md` says so. Refs: REQ-JRN-011.
- D4 The line cap. The limits are 32 asked IDs, 48 body IDs, and 48 omit IDs, about 2.5 KB at the worst. Over the cap the writer drops `body`, then `omit`, then `ask`, and sets `q.cut`. The order keeps what the measure needs most: `omit` and `ask`. `err` is out of the ladder, because only exit 3 writes it. Refs: REQ-JRN-010.
- D5 The follow-up window. A `bundle` line is a follow-up of the latest earlier line with `q.n.omit`, inside 30 minutes. The rule uses file order and `at` only, so `report` stays a pure function of the files and writes need no read. It matches the loop: one `context`, then a `bundle` for each lost ID. The next `context` line closes the window, so a later call belongs to the later run. The 30 minutes stop a call a day later from joining an old run. Rejected: the current task, because `bundle <REQ>` has no task and the sink would have to read `.ctx/current.json`. Rejected: the next N runs, because the count of other commands in between is noise. A cut line undercounts, and the report says how many lines were cut. Refs: REQ-JRN-014.
- D6 The report. `## Query log` lists the 10 IDs that lost their body most often, the mean omitted count, the follow-ups, and the follow-ups per `context`. Ties sort by ID. A figure with no run is `n/a`. Refs: REQ-JRN-013.
- D7 The bench proxy. No agent runs on the external repos, so `scripts/recall.mjs` counts `labelled_body_lost`: the labelled requirements whose every header ends with `| body omitted`. Each is a `bundle <ID>` that an agent needs. It reports the figure beside the 087 figures in `recall-external` output. Task 1.1 records the before figures from `main` first. Refs: REQ-STAT-018.
- D8 The reason classes. `bodies_by_reason` counts printed and lost bodies for `ref`, `delta`, and `other`. It answers the 087 question: do `delta of` cards take body budget from code, test, and decision cards. It measures and changes no output. Refs: REQ-STAT-019.
- D9 Flooding stays unfixed. A cap on delta bodies changes `context` output and the goldens. If the figures of task 3.1 call for it, the record names it as the next change. Refs: ADR-010.

## Risks / Trade-offs

- The journal now holds IDs. A user who files `report` shares them. The user reviews the text before filing, as ADR-009 says, and the section lists only IDs and counts.
- The follow-up count is a proxy. An agent may read a body with `bundle` for another reason. The report names the rule so a reader can judge it.
- `task start` and `context` both feed the window. A loop run counts each `task start` once.
- A line cut at the cap undercounts. The count of cut lines shows how large the error is.
- Rotation at 256 KB drops old lines. A window across the rotation point reads `runs.1.jsonl` first, and a line lost to rotation is lost.
