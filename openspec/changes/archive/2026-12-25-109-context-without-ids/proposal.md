## Why

`context` and `query` read only requirements with an ID. A project without IDs must run `adopt` first, and `adopt` rewrites its specs.

- **Two outside projects get no requirement today.** interlock and spek hold 1,294 requirements and no ID.
- **The budget holds a quarter of a change.** At the median, the delta specs of an interlock change have 34,218 characters. `context` prints 8,000, in the order of the IDs.
- **Two open changes mix their texts.** When both modify one requirement, a task of the second change gets the text of the first. Release 0.8.0 does this too.
- **An upgrade keeps the old index.** The new version finds nothing new until a file changes.
- **The README speaks to maintainers.** The owner asked for a friendly one that sells the tool.

## What Changes

1. **Names.** A requirement without an ID gets a key from its capability and title, such as `auth#user-login`. `context`, `bundle`, `query`, and `related` read it. No spec file changes.
2. **Order.** When a task cites no requirement, the requirements of its change print by the words that they share with the task. A note calls this order a guess.
3. **Own change first.** A task gets the text of its own change.
4. **Fresh index.** Another version of spec-ctx builds the index again.
5. **README.** It opens with the result and starts in four steps. It promises only what release 0.8.0 does.

## Job and measure

Context. A throwaway build gave the trial figures. The agent labelled 16 random tasks by hand, before it saw any order.

| Without `adopt` | Today | Trial | Target |
| --- | --- | --- | --- |
| Labelled requirements that print, archived tasks | 0 of 447 | 446 | 95 percent |
| Needed requirements that print, open tasks | 0 of 30 | 30 | 95 percent |
| Needed requirements with full text | 0 of 30 | 20 | 18 |
| First requirement is a needed one | 0 of 16 | 14 | 12 |

## Choice of the owner

Context leads the product line of 1.0, and several agents come second. The owner chose this on 2026-12-25.

## Choices of the agent

- The order replaces the short texts of issue #82, which gave fewer full texts.
- Without `init`, the index goes into a folder that git ignores.

## Out of scope

- `check`, `next`, `task done`, and the gate without IDs.
- FylloCode, the third project of the 0.9 condition. This session cannot read it.
