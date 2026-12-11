## Why

A task that cites no requirement gets the delta requirements of its change as `delta of` cards (change 087). They crowd each other inside the 8,000 character budget. Their cards lose the body, and a card has no title. The agent sees an ID and nothing else.

The record of change 088 measured it. The mean count of labelled requirements with no body for one task is 8.65, 12.15, and 4.25 on fyllocode, interlock, and spek. Code, test, and decision cards lost no body in those repos. Each lost body is one `bundle <ID>` call.

A cap on the delta cards that print a body would raise the count. The experiments in `design.md` show it. A cap of 2 gives 11.0, 13.1, and 5.6.

## What Changes

- A delta card whose full body does not fit prints a short body. It is the requirement header and the first paragraph, cut at 300 code points. The card ends with `| body shortened`.
- `--json` gains `body_shortened`. `complete` is false while it is not empty.
- The journal counts a shortened card as a card without its full body. The follow-up count then stays true.
- The recall report gains `labelled_body_short_mean` and a `short` count in `bodies_by_reason`. `labelled_body_lost_mean` keeps its meaning.
- The help text of `bundle --budget` and `context --budget` names the new marker.

## Layer and benefit

Layer 1, retrieval (ADR-007, ADR-010 decision 1). The output of `context` on a task with no citation tells the agent what each delta requirement says. The agent reads less by hand.

The measure is `labelled_body_lost_mean` on the external repos. The design figures are 2.5, 3.65, and 0.15, against 8.65, 12.15, and 4.25. The guard is `body_recall` of 0.8 or more on this repository. It stays at 0.83, because cited requirements never shorten.

The cost is plain. Fewer delta cards print the full body, and scenarios need a `bundle` call. The report gives both figures.

## Out of scope

- A reorder of delta cards by relevance. The proxy cannot measure it.
- A change to the delta fallback of 087, to the labels, or to the labels files in `bench/recall`.
- Cited requirements, code, test, and decision cards.
- Version bump, `feat/0.8-record-model`, PR #58, and changes 078 and 079.
