## Why

`context` and `query` read only requirements with an ID. A project without IDs must run `adopt` first, and `adopt` rewrites its specs.

- **Two outside projects get no requirement today.** interlock and spek hold 1,294 requirements and no ID.
- **The budget holds a quarter of a change.** At the median, the delta specs of an interlock change have 34,218 characters. `context` prints 8,000, in the order of the IDs.
- **Two open changes mix their texts.** When both modify one requirement, a task of the second change gets the text of the first. Release 0.8.0 does this too, even with IDs.

## What Changes

1. **Names.** A requirement without an ID gets a key from its capability and title, such as `auth#user-login`. `context`, `bundle`, `query`, and `related` read it. No spec file changes.
2. **Order.** When a task cites no requirement, the requirements of its change print by the words that they share with the task. A note calls this order a guess.
3. **Own change first.** A task gets the text of its own change.

## Job and measure

Context. A throwaway build gave the trial figures. The agent named the needed requirements of 16 random tasks by hand, before it saw any order.

| Without `adopt` | Today | Trial | Target |
| --- | --- | --- | --- |
| Labelled requirements that print, archived tasks | 0 of 447 | 446 | 95 percent |
| Needed requirements that print, open tasks | 0 of 30 | 30 | 95 percent |
| Needed requirements with full text | 0 of 30 | 20 | 18 |
| First requirement is a needed one | 0 of 16 | 14 | 12 |

The slowest p95 was 167 ms.

## Choice for the owner

Which job leads the product line of 1.0?

- **Context first. Recommended.** One command works in each OpenSpec project. Only this repository used several agents so far.
- **Several agents first.** ADR-016 says this today.

## Choices of the agent

- The order replaces the short texts of issue #82. On this repository without its IDs, 82 percent of the needed requirements got full text. With short texts, 63 percent did.
- Without `init`, the index goes into a folder that git ignores.

## Out of scope

- `check`, `next`, `task`, and the gate without IDs.
- FylloCode, the third project of the 0.9 condition. This session cannot read it.
