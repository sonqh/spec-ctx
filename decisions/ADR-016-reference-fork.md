# ADR-016 The reference fork and the scope of 0.9

Status: proposed. Date: 2026-12-17. The lead drafted it for the owner after a trial run of 0.8.0 on the fork. It names the reference fork of ADR-011 and sets the scope of 0.9. ADR-007, ADR-011, and ADR-014 stay in force where this record does not change them.

## Context

ADR-011 ties 0.9 to a reference fork: run `adopt`, label 20 tasks, and reach recall 0.9 within the default budget. It also sets a bootstrap target of 10,000 characters of spec text before the first edit. The work waited for the owner to attach the fork.

The recent issues and patch releases came from dogfood on this repository and from one consumer. They prove layer 2: the loop, evidence, and reverify. They do not prove layer 1 on a repository with its own grammar and no hand tags. This repository tags every link by hand.

On 2026-12-17 the owner attached a private fork of a private product repository. This record does not name it, because this repository is public. It keeps its specs in its own folders, not in OpenSpec grammar. A trial with 0.8.0 and three declared kinds found these facts:

- The build indexed 270 IDs in 0.4 s, and `bundle` printed full cards.
- The fork defines most functional requirements, acceptance criteria, feedback items, and many bugs in rows of markdown tables. 0.8 knows only heading and title sites, so it indexes none of them.
- The fork links with prose and code comments, not with `Refs:` lines. More than 600 source files start a comment with a declared ID. `related` found no link at all.
- spec-ctx reserves the kind name `adr`, although the fork uses a four digit ADR shape that no built-in kind takes.

## Decision

1. That fork is the reference fork of ADR-011. The measures of 0.9 run on it.
2. The fork stays private. Its labels, its `spec-ctx.toml`, and its outputs stay in the fork, on a branch that the owner controls. This public repository records only aggregates: counts, recall, characters, and times. Its fixtures stay invented.
3. 0.9 is layer 1 on the fork. Change 092 adds a `row` site, code and test tags, and a labelled refs line for declared kinds. It measures recall and bootstrap on the fork before and after.
4. ID mentions in prose do not become links in 0.9. A labelled line such as `Spec refs:` is structure, not prose. A later change can add prose links if the measure of 092 shows the gap.
5. The 0.9 measure of stale cards waits for amendments, change 079, which ADR-014 parks. Recall and bootstrap stay the 0.9 targets.
6. Dogfood stays the evidence for layer 2. It does not replace the fork measure for layer 1.
7. The first 1.0 condition of ADR-014 stays: one public OpenSpec repository that the owner does not own passes the contract after `adopt`.
8. The learning trial of ADR-013 stays proposed. The baseline of 092 can serve it later.

## Consequences

- 0.9 has a measure that a stranger's repository can repeat. The 5-minute goal of ADR-008 now covers table rows and comment tags.
- A project whose table repeats one ID in several files gets `duplicate-id` findings. It limits `files` or records a baseline.
- Results on the fork depend on its labels, which only the owner and the lead can see. The verification record names the label rule, the sample, and the fork commit, so a reviewer with access can repeat it.
- The fork can change under the measure. Each run records the fork commit.

Refs: ADR-007, ADR-008, ADR-010, ADR-011, ADR-013, ADR-014
