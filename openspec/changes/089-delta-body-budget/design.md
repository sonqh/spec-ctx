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

The owner asked whether the cut can be 200. The test is the share of requirements whose `SHALL` or `MUST` sentence survives the cut whole. The measure read every requirement of `openspec/specs` on fyllocode (425), interlock (891), and spek (401), and the first paragraph of each. A cut at 200 keeps the whole sentence in 189, 461, and 304 of them, which is 55.6 percent of 1717. A cut at 300 keeps it in 324, 725, and 376, which is 83.0 percent. The word `SHALL` itself survives in 99.8 percent at 200 and 99.9 percent at 300. The 90 percent bar fails at both cuts, so the cut stays 300. It keeps most whole sentences and lowers `lost` to 2.5, 3.65, and 0.15.

## Decisions

- D1 The lever is a short body for delta cards, with the cut at 300. It lowers `lost` to 2.5, 3.65, and 0.15. A cap raises `lost` to 11.0, 13.1, and 5.6, because the labels are the delta cards. A short body only in the left over budget moves `lost` by less than 10 percent, since the greedy fill leaves little room. A short body for every delta card, then the upgrade to full while the budget holds, gives the gain. This change creates no ADR. It serves ADR-010 decision 1.
- D2 The short body is the requirement header and the first paragraph, with no scenario line. The cut is 300 code points at the last space, then ` ...`. The rule keys on class 2 and the reason. The reason starts with `delta of` or `delta in`, the `delta` class of `scripts/recall-labels.mjs`. A `delta in` block at depth 2 is class 3 and fills as a whole block, so it never shortens. The cut counts code points by iteration and never by `.slice`. With no space inside the cut, the cut is hard. A paragraph at most 300 code points gets no ` ...`. The paragraph ends at a blank line or a `####` line. A paragraph that opens a code fence has no short form. A card of another reason never shortens. A short body that is not shorter than the full body is not used. The change adds no rule for the reason of a card (ADR-007 decision 1).
- D3 The marker is ` | body shortened`. It differs from `| body omitted` because the card now holds text. `--json` gains `body_shortened`, and `complete` is false while it is not empty. REQ-QRY-019 changes to name the field, and its scenario IDs and titles stay. REQ-QRY-020 names the second marker. The lists are per block. An ID can sit in `body_shortened` and in `body_omitted`, when its delta block gets a short body and its `main version of` block lost its body. `omitted`, `used`, and `blocks` keep their meaning. REQ-QRY-037 holds the new rule. ADR-014 does not apply, because no writer emits spec text.
- D4 The fill order is one new step. After the cards of class 2, the bodies of class 2 blocks with no short form fill first. Then the short bodies of delta cards fill in print order. Then each short body grows to its full body in print order while the budget holds. Last, the bodies of `main version of` blocks fill. Without this step the old text of a MODIFIED requirement would fill before the new short body. Class 0, class 1, and class 3 keep their order. The print order never changes. The change adds no index load, no new read, and no new sort.
- D5 The journal counts a shortened card as a card that lost its full body. `q.omit` and `q.n.omit` include it, and `q.n.body` does not. `q.omit` is in print order, without a repeat. Without this the live measure of 088, the follow-ups per `context` run, would miss a `bundle` call for the scenarios of a short card. REQ-JRN-009 changes in one phrase. This change creates no ADR (ADR-010 decision 1).
- D6 The recall report keeps `labelled_body_lost_mean` as it is: labelled requirements with only `| body omitted` headers. It adds `labelled_body_short` for the repo, `labelled_body_short_mean`, and a `short` count in `bodies_by_reason`. It adds nothing to `per_task`. A shortened card does not count as card only, since `cardOnly` reads the `| body omitted` marker. The record leads with two figures for each repo: `lost`, and no full body (`lost` plus `short`), with the full body counts beside them. A fall of `lost` alone could hide that fewer full bodies print. REQ-STAT-020 is new and REQ-STAT-019 gains `short`.
- D7 Rejected: a cap on the delta cards that print a body. It raises `lost` on all five repos. Rejected: relevance order of the upgrade step by BM25 of the task title. The proxy does not move, and the experiment shows the same figures within one card. It would add a ranking call to `bundle` and tie it to `query.ts`. A live measure through the query log can justify it later. Rejected: short bodies with the Rationale paragraph or the scenario titles, which cost more characters for less gain. Rejected: a title in every card, which changes every card and every golden.
- D8 The goldens. `tests/parity/run.sh` does not change, as the experiment build shows. The help golden changes, because the `--budget` row of `bundle` and `context` names the new marker. Task 2.1 records it with `SPECCTX_HELP_RECORD=1`. The verification record names it. `bench/recall/*.json` does not change.

## Risks / Trade-offs

- A short body hides the scenarios. An agent that needs them runs one `bundle <ID>`. The report gives the counts of both cards, so the owner can judge. If the owner prefers full text, the answer is a smaller delta set, which is outside this change.
- The cut at 300 is a measured pick. 200 lowers `lost` further and keeps less text. The constant sits in one place in `src/graph/bundle.ts`.
- A first paragraph may hold a `SHALL` sentence after another sentence. The cut can drop it. Real specs in the three repos put the statement first.
- Class 3 blocks (archived decisions and depth 2 entries) can lose room to short bodies. `truncated_mean` here moves by 0.2. Task 7.1 reports it again.
- OpenSpec-spec-ctx gains little (6.75 to 5.45). Its lost bodies are tasks that cite requirements and reach their deltas through the walk. This change does not address their order.
