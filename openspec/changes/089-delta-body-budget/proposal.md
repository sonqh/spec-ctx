## Why

A task that cites no requirement gets the delta requirements of its change as `delta of` cards (change 087). They crowd each other inside the 8,000 character budget. Their cards lose the body. A card has no title, so the agent sees an ID only.

Change 088 measured it. The mean count of labelled requirements with no body for one task is 8.65, 12.15, and 4.25 on fyllocode, interlock, and spek. Each is one `bundle <ID>` call.

A cap on the delta cards that print a body raises the count. A cap of 2 gives 11.0, 13.1, and 5.6.

## What Changes

- A delta card whose full body does not fit prints a short body. It is the requirement header and the first paragraph, cut at 300 code points. The card ends with `| body shortened`.
- `--json` gains `body_shortened`. `complete` is false while it is not empty.
- The journal counts a shortened card as a card without its full body.
- The recall report gains `labelled_body_short_mean` and a `short` count in `bodies_by_reason`. `labelled_body_lost_mean` keeps its meaning. The record and the CHANGELOG give two figures for each repo: lost, and no full body.
- The marker, the JSON field, and the `complete` rule are a feature. The owner picks the version at release.
- The help of `bundle --budget` and `context --budget` names the marker.

## Layer and benefit

Layer 1, retrieval (ADR-007, ADR-010 decision 1). `context` on a task with no citation tells the agent what each delta requirement says.

The measure is `labelled_body_lost_mean` on the external repos. The design figures are 2.5, 3.65, and 0.15, against 8.65, 12.15, and 4.25. The guard is `body_recall` of 0.8 or more on this repository. It stays at 0.83, since cited requirements never shorten.

The cost is plain. Fewer delta cards print the full body, and scenarios need a `bundle` call. The report gives both figures.

## Out of scope

- A reorder of delta cards by relevance. The proxy cannot measure it.
- The delta fallback of 087 and the files in `bench/recall`.
- Cited requirements, code, test, and decision cards.
- Issues #64 part b, #55, and #61.
- Changes 078 and 079, the record model branch `feat/0.8-record-model`, and PR #58.
- A version bump.
