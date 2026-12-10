## Why

ADR-010 sets one measure for retrieval: the number of `bundle <ID>` calls an agent makes after one `context`. Nobody can read it today. The journal of ADR-009 records no ID. The 087 record found bundle flooding. On the three external repos, `context` now prints about 7,800 characters at the median. The mean count of `body_omitted` IDs rose from 4.3 to 12.2. The record promised that this change reports the follow-up `bundle` calls first. ADR-010 item 3.6 and item 7 of the ADR-014 order of work ask for the query log.

## What Changes

- A `context` run and a `task start` run add three lists of IDs to the existing journal line. They hold the asked IDs, the IDs printed with a body, and the IDs that lost their body. The line stays `v: 1`. The new key `q` is optional, so old lines read as before.
- A `bundle` run adds the IDs it got.
- A line over 4 KB drops lists in a fixed order and keeps the counts.
- `report` gains a section. It lists the IDs that lost their body most often, and the follow-up `bundle` calls for each `context`. A follow-up is a `bundle` of an omitted ID before the next `context` and within 30 minutes.
- The journal holds IDs and counts only. It holds no code path, no spec text, and no free-text query.
- The recall bench gains a proxy for the external repos. It counts the labelled requirements whose body `context` omitted. It also counts printed and lost bodies by card reason.

## Layer and benefit

Layer 1, retrieval. It makes the retrieval measure of ADR-010 readable on real use and on repos where no agent can run. The benefit is a number: the follow-up `bundle` calls per `context`, and the IDs that lose their body most. The next change on bundle flooding starts from that number.

## Out of scope

- A fix for bundle flooding. If the measure shows a need, a later change caps delta bodies.
- Any new file, command, flag, network call, server, daemon, or dependency.
- A change of the bundle output. Issue 64 part b, issue 55, issue 61, changes 078 and 079, and the record model branch.
- A version bump.
