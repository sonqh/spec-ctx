## Why

ADR-016 makes a private fork the reference fork of ADR-011. A trial of 0.8.0 there found two layer 1 gaps.

- The fork defines most requirements in rows of markdown tables. 0.8 reads only heading and title sites, so they miss the index.
- The fork links code with a comment that starts with the ID, such as `// FR-012: ...`, and bugs with a labelled line such as `Spec refs:`. spec-ctx reads neither, so `related` finds no link.

## What Changes

- A declared kind can take the site `row`: a markdown table row whose first cell starts with the ID. A kind can list more than one site. A heading or a title site of an ID wins over its row sites.
- A comment marker that a declared ID follows is a tag line. Every built-in or declared ID after the marker links. A source file gives a code entry, and a test file gives a test entry. A `Covers:` line also takes declared IDs.
- A kind can name labels in `refs`. A line inside its entry that starts with a label counts as a `Refs:` line.
- The recall benchmark takes declared inputs. The first tasks measure recall and bootstrap on the fork with the index rules of 0.8.0, and the last task again.

## Layer and benefit

Layer 1. A repository with its own grammar and no `Refs:` lines gets its requirements into the index and its code and tests into `related` and `context`.

Measures:
- On the fork, recall within the default budget on 20 labelled inputs, before and after. The 0.9 target is 0.9.
- Bootstrap on the fork: the characters of one `context` run against the six file read that the fork asks for. The target is 10,000 or fewer.
- This repository keeps 0 findings, and the parity goldens stay as they are.
- The index build time of this repository rises by 10 percent at most.

## Out of scope

- ID mentions in prose and links from the other cells of a row (ADR-016 item 4). Stale cards, which wait for change 079.
- `id new` for a declared kind, `uncovered` for a declared kind, and any change to built-in parsing when no kind is declared.
- Labels, config, or output of the fork in this repository (ADR-016 item 2).
- The release of 0.9.0.
