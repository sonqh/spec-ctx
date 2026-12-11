## Why

ADR-010 sets one measure for retrieval: the `bundle <ID>` calls an agent makes after one `context`. Nobody can read it today, because the journal of ADR-009 records no ID. The 087 record found bundle flooding. On the external repos, `context` prints about 7,800 characters at the median, and the mean count of `body_omitted` IDs rose from 4.3 to 12.2. The record promised that this change reports the follow-up calls first. ADR-010 item 3.6 and ADR-014 item 7 ask for the query log.

## What Changes

- A `context` or `task start` run adds two lists to the existing journal line: the asked IDs and the IDs that lost their body. Counts cover the printed bodies. The line stays `v: 1`, and the new key `q` is optional.
- A `bundle` run adds the IDs it got.
- A line over 4 KB drops lists in a fixed order and keeps the counts. A failure to build the record never changes a run.
- `report` gains a section. It lists the IDs that lost their body most often, and the follow-up `bundle` calls per run. A follow-up is a `bundle` of an omitted ID within 30 minutes, before the next `context`. The section splits `context` from `task start`.
- The lists hold requirement, scenario, and ADR IDs only. Task and decision IDs carry the change folder name, so they stay out. So do paths, spec text, and free-text queries.
- The recall bench counts the labelled requirements whose body `context` omitted, and printed and lost bodies by card reason.

## Layer and benefit

Layer 1, retrieval. It makes the ADR-010 measure readable on real use and, by proxy, on repos where no agent can run. The benefit is a number: follow-up `bundle` calls per `context`, and the IDs that lose their body most.

## Out of scope

- A fix for bundle flooding.
- The reorder that the 087 record promised, `delta of` cards after the other depth-1 cards. This change only measures it. The next change does it if `bodies_by_reason` shows a need.
- Any new file, command, flag, network call, server, daemon, or dependency.
- Issue 64 part b, issue 55, issue 61, changes 078 and 079, and the record model branch.
- A version bump.
