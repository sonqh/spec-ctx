# Design

## Context

- interlock keeps 88 of its 104 capabilities in nested folders, such as `specs/distribution/npm-package/`. Release 0.8.0 reads one level only.
- Its titles are whole sentences. Their median has 76 characters, and the median of spek has 27.
- A throwaway build on a scratch copy gave the figures below. The first set is the 16 open tasks with hand labels, from `trial-labels.json`. The second set is 120 archived tasks of this repository with each ID removed. There the old citations are the labels.

| Order of the requirements | Full text, of 30 | First one right, of 16 | Full text, of 206 | First one right, of 120 |
| --- | --- | --- | --- | --- |
| By name | 13 | 4 | 58 percent | 25 percent |
| Whole words, chosen | 21 | 14 | 82 percent | 85 percent |
| The ranking of `query` | 20 | 12 | 81 percent | 78 percent |
| Whole words, with the short texts of issue #82 | 17 | 14 | 67 percent | 85 percent |

## Decisions

- D1 A name is no ID. It changes with its title, no project file holds it, and no link uses it. ADR-002 gets a section that says so. The index keeps the names in a list of their own, so `check`, `stats`, `next`, and the gate stay as they are.
- D2 A name has at most 40 characters of the title. The limits 30, 40, and 60 gave the same result within one label, and a short name leaves room for text. A cut name ends with four hex digits, because long titles often start alike (ADR-002). A name that two titles share ends with them too.
- D3 The word order compares whole words. `query` looks for parts of words, which fits a search term and not a sentence. Both use one formula, BM25. Pairs of letters stand for the words of a text with no spaces. It needs no model and no index of its own (ADR-003).
- D4 The main version of an uncited requirement comes last. The task builds the pending text, and the old text took the room of two or three other requirements (ADR-016, the job of context).
- D5 Own change first is one view of the entries. In that view the version of the own change is canonical, so each reader of the bundle sees the same state. When no other change holds the ID, the view is the old list itself. REQ-IDX-003 keeps its order for everything else (ADR-016).
- D6 The mark of the index is the version of the package, and no format number. Somebody must remember to raise a number, and pull request #91 shows that nobody did. The parity golden holds a fixed word in its place, so a release does not change it. It creates no ADR.
- D7 The place of the index follows `.gitignore`, not `spec-ctx.toml`. The problem is the untracked file, and `.gitignore` decides that. `build` keeps its path, because a user asks for that file. It creates no ADR.
- D8 The run journal takes no name, because a name holds the title of a requirement. ADR-009 allows IDs and counts only.
- D9 The README keeps its rules on links, limits, and proof. Its figures come from two public projects at a pinned commit, so no release changes them. The table with the numbers of this repository goes, because it says nothing to a new user. It replaces the rule of change 108 on the README numbers, in ADR-016.
- D10 The external measure gets a second pass, on a copy with no config and no IDs. It is the second condition of 0.9.0 in ADR-016. The word order gets a test on this repository without its IDs, so it needs no network.
- D11 ADR-016 gets the choice of the owner. Context leads the product line of 1.0, and several agents come second.

## Lanes

- First: the names in the index. The retrieval reads them.
- Independent: the README. It shares no file with the engine.
- Shared files: `src/graph/bundle.ts` belongs to three tasks, in order.
- One group is enough, because one agent builds the change.

## Risks / Trade-offs

- The order is a guess, and the note says so. In 2 of 16 tasks the first requirement was a wrong one.
- A new title gives a new name. An old name then exits 2 as an unknown ID.
- Two titles of one capability that differ only in signs share a name. None of the 1,200 main requirements in the trial did.
- Each upgrade builds the index once, in less than one second.
- The picture of the README has a `main` URL, so GitHub shows it only after the merge.
