## Why

A question to the owner is a real decision, so it must come early and stop only the work that needs the answer. Today it does not.

- **One question stops everything.** In a test project, change 001 waited for its plan approval, and change 002 had one. `next` returned the question of 001 and no work. A question on task 001/1.1 also stopped the free second lane of 001.
- **The question comes late.** The owner sees a plan after the spec, the design, and the tasks exist. Change 102 had all of them when the owner rejected its main part.
- **Most stops hold no open choice.** Of 200 questions here, 164 are the fixed plan and archive stops.
- **`learn` found nothing.** Five changes after 096 gave no test and no proposal. ADR-017 says to remove the step then.

## What Changes

1. **A question stops only what needs it.** A plan question stops its change. A task question stops that task, the rest of its lane, and the lanes after it. `next` gives other free work, and names each open question.
2. **Ask on one page.** The agent asks for the plan approval with the proposal alone. It lists each choice of the owner with a recommendation. It then writes the spec and the tasks with no second stop. It asks again only when a choice in the proposal changes.
3. **Decide the rest.** The agent makes a choice that is easy to undo, and lists it in the pull request.
4. **One last decision.** This repository sets `[loop] archive = "auto"`. The archive goes into the pull request, and the merge is the approval.
5. **Remove `learn`.** The review skills in `next` stay. No release has `learn`.
6. **Less process in `CLAUDE.md` and ADR-016.** A bug fix with no change of a requirement needs a failing test and a pull request, but no change folder. A plan gets a review when it touches stored data or work at the same time. Each agent takes a whole change. The trial and change 099 go.

## Job and measure

Coordination.

| Measure | Today | Target |
| --- | --- | --- |
| The two cases above in which `next` gives the free work | 0 | 2 |
| Fixed stops for one change, before the merge | 2 | 1 |

## Out of scope

- A default answer after some time. No answer is no approval.
- New lane features.
