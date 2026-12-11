## Context

Change 088 found that lost bodies are delta requirements that compete with each other. Class `other` (code, test, decision) lost 0 bodies on four of five repos. `bundle` fills in print order. It gives each delta card its full body until the budget ends. A card with no body has no title, so the agent gets an ID and no text.

The experiments ran on a throwaway copy of this repository. They used `scripts/recall.mjs` with `--runs 1` on the five repos of `bench/recall`. They are not committed. Figures are for 20 tasks of each repo. `lost` is `labelled_body_lost_mean`. `full` is the count of delta cards with a full body. `short` is the count of delta cards with a short body. The baseline is main at a28d12d.

| variant | fyllocode lost, full, short | interlock | spek |
| --- | --- | --- | --- |
| baseline | 8.65, 86, 0 | 12.15, 55, 0 | 4.25, 64, 0 |
| cap of 2 full delta bodies | 11.0, 39, 0 | 13.1, 36, 0 | 5.6, 37, 0 |
| cap of 4 full delta bodies | 9.35, 72, 0 | 12.35, 51, 0 | 4.4, 61, 0 |
| short body only in the left over budget | 8.1, 86, 11 | 11.35, 55, 16 | 3.65, 64, 12 |
| short first, statement and Rationale | 5.0, 44, 115 | 8.9, 10, 110 | 1.9, 33, 78 |
| short first, first paragraph | 2.95, 47, 153 | 7.55, 11, 136 | 0.95, 47, 83 |
| short first, paragraph cut at 500 | 2.9, 47, 154 | 6.0, 16, 162 | 0.65, 51, 85 |
| short first, paragraph cut at 400 | 2.85, 49, 153 | 5.2, 16, 178 | 0.4, 51, 90 |
| short first, paragraph cut at 300 | 2.5, 52, 157 | 3.65, 17, 208 | 0.15, 52, 94 |
| short first, paragraph cut at 200 | 1.85, 56, 166 | 1.75, 25, 238 | 0, 58, 91 |
| cut at 300, upgrade order by BM25 of the task title | 2.5, 52, 157 | 3.65, 14, 211 | 0.15, 51, 95 |

The three external repos reach their deltas through `delta of` only, so the reason set does not change their rows. The cut at 300 with both reasons (`delta of` and `delta in change of`) also moves OpenSpec-spec-ctx from 6.75 to 5.45. It moves this repository from 1.75 to 1.0 body omitted IDs. The `body_recall` here stays 0.8333 (45 of 54). Recall stays 0.9825 here and does not move on the other repos. `truncated_mean` here moves from 10.1 to 10.3. The p95 of `context` stays inside the noise. Fyllocode went from 212.5 to 180.5 ms. Interlock went from 222.2 to 219.2. Spek went from 158.1 to 161.2. `tests/parity/run.sh` on the experiment build reports 7 commands identical.

The count of labelled requirements with no full body (`lost` plus `short`) is not lower. For cut 300 it is 10.35, 14.05, and 4.85 against 8.65, 12.15, and 4.25. The short body trades full text for the statement. Scenarios need a `bundle` call.

## Decisions

- D1 The lever is a short body for delta cards, with the cut at 300. It lowers `lost` to 2.5, 3.65, and 0.15. A cap raises `lost` to 11.0, 13.1, and 5.6, because the labels are the delta cards. A short body only in the left over budget moves `lost` by less than 10 percent, since the greedy fill leaves little room. A short body for every delta card, then the upgrade to full while the budget holds, gives the gain. This change creates no ADR. It serves ADR-010 decision 1.
- D2 The short body is the requirement header and the first paragraph, with no scenario line. The cut is 300 code points at the last space, then ` ...`. The rule applies to reasons that start with `delta of` or `delta in`. The same set is the `delta` class of `scripts/recall-labels.mjs`. A card of another reason never shortens. A short body that is not shorter than the full body is not used. The change adds no rule for the reason of a card (ADR-007 decision 1).
- D3 The marker is ` | body shortened`. It differs from `| body omitted` because the card now holds text. `--json` gains `body_shortened`. `complete` is false while it is not empty. `omitted`, `body_omitted`, `used`, and `blocks` keep their meaning. REQ-QRY-019 stays as it is, since it only names the condition that `complete` needs. REQ-QRY-020 names the second marker. REQ-QRY-037 holds the new rule. ADR-014 does not apply, because no writer emits spec text.
- D4 The fill order is one new step. After the cards of class 2, the bodies of class 2 blocks with no short form fill first. Then the short bodies of delta cards fill in print order. Then each short body grows to its full body in print order while the budget holds. Class 0, class 1, and class 3 keep their order. The print order never changes. The change adds no index load, no new read, and no new sort.
- D5 The journal counts a shortened card as a card that lost its full body. `q.omit` and `q.n.omit` include it, and `q.n.body` does not. Without this the live measure of 088, the follow-ups per `context` run, would miss a `bundle` call for the scenarios of a short card. REQ-JRN-009 changes in one phrase. This change creates no ADR (ADR-010 decision 1).
- D6 The recall report keeps `labelled_body_lost_mean` as it is: labelled requirements with only `| body omitted` headers. It adds `labelled_body_short_mean` and a `short` count in `bodies_by_reason`. The owner sees both figures. A fall of `lost` alone could hide that fewer full bodies print. REQ-STAT-020 is new and REQ-STAT-019 gains `short`.
- D7 Rejected: a cap on the delta cards that print a body. It raises `lost` on all five repos. Rejected: relevance order of the upgrade step by BM25 of the task title. The proxy does not move, and the experiment shows the same figures within one card. It would add a ranking call to `bundle` and tie it to `query.ts`. A live measure through the query log can justify it later. Rejected: short bodies with the Rationale paragraph or the scenario titles, which cost more characters for less gain. Rejected: a title in every card, which changes every card and every golden.
- D8 The goldens. `tests/parity/run.sh` does not change, as the experiment build shows. The help golden changes, because the `--budget` row of `bundle` and `context` names the new marker. Task 2.1 records it with `SPECCTX_HELP_RECORD=1`. The verification record names it. `bench/recall/*.json` does not change.

## Risks / Trade-offs

- A short body hides the scenarios. An agent that needs them runs one `bundle <ID>`. The report gives the counts of both cards, so the owner can judge. If the owner prefers full text, the answer is a smaller delta set, which is outside this change.
- The cut at 300 is a measured pick. 200 lowers `lost` further and keeps less text. The constant sits in one place in `src/graph/bundle.ts`.
- A first paragraph may hold a `SHALL` sentence after another sentence. The cut can drop it. Real specs in the three repos put the statement first.
- Class 3 blocks (archived decisions and depth 2 entries) can lose room to short bodies. `truncated_mean` here moves by 0.2. Task 7.1 reports it again.
- OpenSpec-spec-ctx gains little (6.75 to 5.45). Its lost bodies are tasks that cite requirements and reach their deltas through the walk. This change does not address their order.
