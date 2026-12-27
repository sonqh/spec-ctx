# Verification of change 109-context-without-ids

Date: 2026-12-25. Node 22, Linux.

## Job

Context (ADR-016, job 1). A project that never ran `adopt` got no requirement from `context`. The second condition of 0.9.0 asks for 95 percent there, with no change to a tracked file.

## A project with no IDs

`bash scripts/recall-external.sh --check --only <name>` clones a public project at its pinned commit. It runs `context` on 20 finished tasks, with no `adopt` and no config. The labels are the ones of `bench/recall/`. Each number counts the labelled requirements.

| Project | With a card, 0.8.0 | With a card, this change | With full text, this change |
| --- | --- | --- | --- |
| `interlock` | 0 of 298 | 298 of 298 | 49 |
| `spek` | 0 of 149 | 149 of 149 | 66 |
| `fyllocode` | 0 of 259 | 259 of 259 | 79 |

Git lists no changed file after the runs. These tasks have 15, 7, and 13 labels on average, so the default budget holds the full text of a part.

The change had no access to `fyllocode`. Its row comes from a run on 2026-12-26, on `main` at commit `257de64`. The same run gave the same numbers again for the other two projects. The total is 706 of 706, so the second condition of 0.9.0 is met.

## The order

The first set holds 16 open tasks of the two projects. The author picked the needed requirements by hand before any order existed. `trial-labels.json` in the change folder lists them. The second set holds 120 finished tasks of this repository, with each ID removed. The old citations are the labels. `tests/query/word-order.test.ts` repeats it.

| Measure | ID order | Word order |
| --- | --- | --- |
| Hand labels, full text | 13 of 30 | 21 of 30 |
| Hand labels, the task needs the first requirement | 4 of 16 | 14 of 16 |
| This repository, full text | 120 of 206 | 168 of 206 |
| This repository, the task needs the first requirement | 30 of 120 | 99 of 120 |

Every needed requirement of the first set has a card in both orders. The second set has 204 of 206 in both.

## A project with IDs

76 commands ran on a copy of this repository with the engine of `main` and with this one. They are `context`, `related`, `bundle`, `query`, `status`, `check`, `stats`, and `next`. Every output is the same.

## Time

`context` takes 115 to 191 ms at the median in the two projects. 0.8.0 takes 128 ms there and finds no requirement.

## The figures of the README

The README compares the default limit of 8,000 characters with the size of a finished change. A change counts the four files that the apply step of OpenSpec reads: the proposal, the design, the tasks, and the delta specs. `interlock` has 105 changes with a median of 48,716, at commit `970e55c`. `spek` has 110 changes with a median of 14,612, at commit `c09d10f`. This command prints the sizes in order, and the median is the middle line:

```bash
for d in openspec/changes/archive/*/; do
  find "$d" \( -path '*/specs/*.md' -o -name proposal.md -o -name design.md -o -name tasks.md \) -exec cat {} + | LC_ALL=C.UTF-8 wc -m
done | sort -n
```

The figures belong to the two projects at these commits, so a release of spec-ctx does not change them. An agent that builds a whole change in one session reads the four files once, not once for each task.

## Limits

- The order is a guess from shared words. It knows no synonym. At the default budget, 9 of the 30 needed requirements print only their card.
- A name comes from the title. When a title changes after the archive, the old task loses its requirement. This is the case for the 2 labels with no card in this repository.
- The labels of `bench/recall/` come from a rule. The author of this change picked the hand labels, so neither set is independent.
- A name proves nothing. Citations, evidence, `check`, and the gate still need IDs.
